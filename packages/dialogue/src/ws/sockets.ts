import type {
  ConversationView,
  ConversationWatch,
  ConversationWindow,
  EntryQuery,
  RegistryReader,
  WatchEnd,
} from "@earendil-works/pi-durable";
import type { Connection, ConnectionContext } from "agents/lifecycle";
import type { WebSocketMessage, WebSocketsOptions } from "agents/websockets";
import { ROOT_SESSION, type PiHarness, type PiReceipt, type PiSession, type PiSubmitOptions } from "agents/harness/pi";
import type { UserInput } from "@earendil-works/pi-durable";
import {
  SOCRATES_WS_PROTOCOL,
  WS_ERROR_CODES,
  WS_PROTOCOL_MISMATCH_CLOSE,
  WS_PROTOCOL_MISMATCH_REASON,
  type ConclusionKind,
  type ServerMessage,
  type WsErrorCode,
  type WsOkResponse,
  type WsParams,
  type WsRequestFrame,
  type WsRequestIssue,
  type WsSettledOutcome,
  parseWsRequest,
  requestedProtocols,
} from "@socrates/contract";
import { entryIdOf, headEntryId } from "./protocol";
import {
  type SessionBinding,
  type SocketIdentity,
  UNBOUND,
  bindBtw,
  identityExpired,
  parseSocketAttachment,
  serializeAttachment,
  sessionOf,
} from "./connection-state";

export type { SocketIdentity } from "./connection-state";

export type Authorize = (request: Request) => Promise<SocketIdentity | null>;
export type ReverifyOutcome = "member" | "revoked" | "error";
export type Reverify = (identity: SocketIdentity) => ReverifyOutcome | Promise<ReverifyOutcome>;
export type CanSubmit = (identity: SocketIdentity) => boolean | Promise<boolean>;
export type SubmitRoute = (handle: PiSession, input: UserInput, options: PiSubmitOptions) => Promise<PiReceipt>;
export type OpenBtw = () => Promise<string>;
export type Conclude = () => Promise<number>;
export type ConclusionOf = () => ConclusionKind;

export interface ChatSocketsPorts {
  readonly authorize?: Authorize;
  readonly submitRoute?: SubmitRoute;
  readonly canSubmit?: CanSubmit;
  readonly assertSendAllowed?: (identity: SocketIdentity) => Promise<void>;
  readonly openBtw?: OpenBtw;
  readonly recentRunFailure?: (session: string) => string | undefined;
  /**
   * Every socket the host currently holds, live or hibernated. Revocation
   * pushes need it: the in-memory map alone misses sockets that outlived an
   * eviction, so a host that forgets this port cannot answer disconnects.
   */
  readonly connectionsOf?: () => Iterable<Connection>;
  readonly conclude?: Conclude;
  readonly conclusionOf?: ConclusionOf;
}

export class SubmitForbiddenError extends Error {
  constructor() {
    super("Only the thread's student may submit");
    this.name = "SubmitForbidden";
  }
}

export class UnknownSessionError extends Error {
  constructor() {
    super("No side session with that id in this thread");
    this.name = "UnknownSession";
  }
}

const OPEN = 1;
const MAX_ENTRIES_LIMIT = 100;

function isWsErrorCode(value: string): value is WsErrorCode {
  return WS_ERROR_CODES.has(value);
}

interface ActiveWatch {
  readonly generation: number;
  readonly handle: ConversationWatch;
}

interface ConnectionState {
  readonly identity: SocketIdentity;
  binding: SessionBinding;
  watch: ActiveWatch | null;
  /** Highest watch generation requested on this record, tracked at request time because installs race. */
  requestedGeneration: number;
}

function resumeAfter(view: ConversationView): ConversationWindow {
  const newest = view.entries.at(-1)?.id ?? view.before;
  return newest === undefined ? {} : { from: entryIdOf(newest + 1) };
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState !== OPEN) return;
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // The socket closed between the state check and the send.
  }
}

/**
 * Watches live in memory, so the host calls `reattach()` from its `onStart`
 * for sockets that outlived the isolate.
 */
export class ChatSockets {
  readonly #harness: PiHarness;
  readonly #registry: RegistryReader;
  readonly #authorize?: Authorize;
  readonly #submitRoute?: SubmitRoute;
  readonly #canSubmit?: CanSubmit;
  readonly #assertSendAllowed: ChatSocketsPorts["assertSendAllowed"];
  readonly #openBtw?: OpenBtw;
  readonly #conclude?: Conclude;
  readonly #conclusionOf?: ConclusionOf;

  readonly #recentRunFailure?: (session: string) => string | undefined;
  readonly #connectionsOf?: () => Iterable<Connection>;
  readonly #connections = new Map<Connection, ConnectionState>();
  #watchGeneration = 0;

  constructor(harness: PiHarness, registry: RegistryReader, ports: ChatSocketsPorts = {}) {
    this.#harness = harness;
    this.#registry = registry;
    this.#authorize = ports.authorize;
    this.#submitRoute = ports.submitRoute;
    this.#canSubmit = ports.canSubmit;
    this.#assertSendAllowed = ports.assertSendAllowed;
    this.#openBtw = ports.openBtw;
    this.#recentRunFailure = ports.recentRunFailure;
    this.#connectionsOf = ports.connectionsOf;
    this.#conclude = ports.conclude;
    this.#conclusionOf = ports.conclusionOf;
  }

  options(): WebSocketsOptions {
    return {
      handlers: {
        onConnect: (connection, ctx) => this.#onConnect(connection, ctx),
        onMessage: (connection, message) => this.#onMessage(connection, message),
        onClose: (connection) => void this.#dropped(connection),
        onError: (connection) => void this.#dropped(connection),
      },
    };
  }

  async reattach(connections: Iterable<Connection>, reverify?: Reverify): Promise<void> {
    for (const connection of connections) {
      const attachment = parseSocketAttachment(connection.state);
      if (attachment === null) {
        this.#refuse(connection);
        continue;
      }
      if (attachment.protocol !== SOCRATES_WS_PROTOCOL) {
        this.#versionMismatch(connection);
        continue;
      }
      const outcome = identityExpired(attachment.identity, Date.now())
        ? "revoked"
        : reverify
          ? await reverify(attachment.identity)
          : "member";
      if (outcome === "revoked") {
        this.#refuse(connection);
        continue;
      }
      if (outcome === "error") {
        void this.#unavailable(connection);
        continue;
      }
      this.#connections.set(connection, {
        identity: attachment.identity,
        binding: attachment.binding,
        watch: null,
        requestedGeneration: 0,
      });
      if (attachment.binding.kind === "btw" && !(await this.#isBtwSession(attachment.binding.session))) continue;
      await this.#watchOrClose(connection);
    }
  }

  async #releaseWatch(record: ConnectionState): Promise<void> {
    const watch = record.watch;
    record.watch = null;
    await watch?.handle.stop();
  }

  async #shutdown(
    socket: Connection,
    code: 1008 | 1011 | typeof WS_PROTOCOL_MISMATCH_CLOSE,
    reason: string,
  ): Promise<void> {
    const record = this.#connections.get(socket);
    this.#connections.delete(socket);
    if (record) await this.#releaseWatch(record);
    try {
      socket.setState(null);
    } catch {
      // The socket already went away.
    }
    try {
      socket.close(code, reason);
    } catch {
      // Already closed.
    }
  }

  #refuse(socket: Connection): void {
    void this.#shutdown(socket, 1008, "unauthorized");
  }

  #versionMismatch(socket: Connection): void {
    void this.#shutdown(socket, WS_PROTOCOL_MISMATCH_CLOSE, WS_PROTOCOL_MISMATCH_REASON);
  }

  #unavailable(socket: Connection): void {
    void this.#shutdown(socket, 1011, "verification unavailable");
  }

  async #dropped(socket: Connection): Promise<void> {
    const record = this.#connections.get(socket);
    if (!record) return;
    this.#connections.delete(socket);
    await this.#releaseWatch(record);
  }

  async disconnectUser(userId: string): Promise<void> {
    for (const [socket, record] of [...this.#connections]) {
      if (!(record.identity.kind === "member" && record.identity.userId === userId)) continue;
      await this.#shutdown(socket, 1008, "unauthorized");
    }
    for (const socket of this.#connectionsOf?.() ?? []) {
      if (this.#connections.has(socket)) continue;
      const attachment = parseSocketAttachment(socket.state);
      if (attachment?.identity.kind !== "member" || attachment.identity.userId !== userId) continue;
      await this.#shutdown(socket, 1008, "unauthorized");
    }
  }

  notifyRunFailure(session: string, failureId: string): void {
    for (const [socket, record] of this.#connections) {
      if (sessionOf(record.binding) !== session) continue;
      this.#sendRunFailure(socket, record, failureId);
    }
  }

  #sendRunFailure(socket: Connection, record: ConnectionState, failureId: string): void {
    if (socket.readyState !== OPEN) return;
    if (parseSocketAttachment(socket.state)?.notifiedRunFailure === failureId) return;
    send(socket, { type: "event", event: "run_failed", code: "llm_unavailable" });
    try {
      socket.setState(
        serializeAttachment({
          identity: record.identity,
          binding: record.binding,
          protocol: SOCRATES_WS_PROTOCOL,
          notifiedRunFailure: failureId,
        }),
      );
    } catch {
      // The socket already went away.
    }
  }

  notifySettled(session: string, operationId: string, outcome: WsSettledOutcome): void {
    for (const [socket, record] of this.#connections) {
      if (sessionOf(record.binding) !== session) continue;
      send(socket, { type: "event", event: "settled", operationId, session, outcome });
    }
  }

  async #onConnect(connection: Connection, ctx: ConnectionContext): Promise<void> {
    if (!requestedProtocols(ctx.request).has(SOCRATES_WS_PROTOCOL)) {
      connection.close(WS_PROTOCOL_MISMATCH_CLOSE, WS_PROTOCOL_MISMATCH_REASON);
      return;
    }
    const authorize = this.#authorize;
    if (authorize) {
      const identity = await authorize(ctx.request);
      if (identity === null) {
        this.#refuse(connection);
        return;
      }
      const record: ConnectionState = { identity, binding: UNBOUND, watch: null, requestedGeneration: 0 };
      connection.setState(serializeAttachment({ ...record, protocol: SOCRATES_WS_PROTOCOL }));
      this.#connections.set(connection, record);
    }
    const conclusion = this.#conclusionOf?.() ?? "open";
    send(connection, {
      type: "event",
      event: "hello",
      protocol: SOCRATES_WS_PROTOCOL,
      tools: this.#registry
        .snapshot()
        .tools()
        .map(({ tool }) => ({ name: tool.name, description: tool.description })),
      conclusion,
    });
  }

  async #watch(socket: Connection, window: ConversationWindow = {}): Promise<void> {
    const record = this.#connections.get(socket);
    if (!record) return;
    const generation = ++this.#watchGeneration;
    record.requestedGeneration = generation;
    const handle = await this.#harness.session(sessionOf(record.binding)).watch(window);
    if (this.#connections.get(socket) !== record || socket.readyState !== OPEN) {
      // The socket was torn down while the watch was being created; the record we captured is detached.
      await handle.stop();
      return;
    }
    if (record.requestedGeneration !== generation) {
      // Two concurrent watch creations resolved out of order: a newer watch was requested on this record —
      // possibly on a session rebound in the meantime, and possibly already installed and streaming — so this
      // stale handle stops instead of installing the superseded window. Requested, not installed, generation is
      // the guard: an older creation resolving while the newer one is still awaiting must not stream either.
      await handle.stop();
      return;
    }
    const previous = record.watch;
    record.watch = { generation, handle };
    void previous?.handle.stop();
    let last = handle.value;
    // Each watch generation owns a frame sequence: the initial view restarts at 0, every ops batch advances it by
    // one, and the cursor carries the view's newest entry id so a client can resume with watch { from: cursor + 1 }.
    let seq = 0;
    send(socket, { type: "event", event: "view", seq, cursor: headEntryId(last), view: last });
    const failureId = this.#recentRunFailure?.(sessionOf(record.binding));
    if (failureId) this.#sendRunFailure(socket, record, failureId);
    handle.start(async (call) => {
      if (call.kind !== "value") return;
      if (socket.readyState !== OPEN) {
        void this.#dropped(socket);
        return;
      }
      if (record.requestedGeneration !== generation) {
        // Superseded — a newer watch has been requested on this record, possibly on a session rebound in the
        // meantime, so this handle must not keep streaming (and will be stopped on its next callback or end).
        void handle.stop();
        return;
      }
      last = call.value;
      send(socket, {
        type: "event",
        event: "ops",
        from: seq,
        to: seq + 1,
        cursor: headEntryId(call.value),
        ops: [...call.ops],
      });
      seq += 1;
    });
    void handle.closed.then((end) => this.#ended(socket, generation, end, last));
  }

  async #ended(socket: Connection, generation: number, end: WatchEnd, last: ConversationView): Promise<void> {
    if (end.kind === "stopped" || end.kind === "aborted") return;
    const record = this.#connections.get(socket);
    if (!record || record.watch?.generation !== generation) return;
    record.watch = null;
    if (record.requestedGeneration !== generation) {
      // A newer watch was requested on this record while this one was installed — possibly on a session rebound
      // in the meantime, or with a client-specified window. Re-watching here would create a duplicate that
      // resumes the CURRENT binding from THIS watch's last view (another conversation's entry ids after a
      // rebind) and would strip the in-flight request's generation, so leave the newer request to install.
      return;
    }
    if (socket.readyState !== OPEN) return;
    await this.#watchOrClose(socket, resumeAfter(last));
  }

  async #watchOrClose(socket: Connection, window: ConversationWindow = {}): Promise<void> {
    try {
      await this.#watch(socket, window);
    } catch (error) {
      console.warn("chat watch lost", error instanceof Error ? error.name : typeof error);
      try {
        socket.close(1011, "Lost the session watch");
      } catch {
        // Already closed.
      }
    }
  }

  #persist(socket: Connection, record: ConnectionState): void {
    const notified = parseSocketAttachment(socket.state)?.notifiedRunFailure;
    try {
      socket.setState(
        serializeAttachment({
          identity: record.identity,
          binding: record.binding,
          protocol: SOCRATES_WS_PROTOCOL,
          ...(notified === undefined ? {} : { notifiedRunFailure: notified }),
        }),
      );
    } catch {
      // The socket already went away.
    }
  }

  async #onMessage(connection: Connection, raw: WebSocketMessage): Promise<void> {
    if (typeof raw !== "string") return;
    const record = this.#connections.get(connection);
    if (this.#authorize && !record) {
      this.#refuse(connection);
      return;
    }
    const parsed = parseWsRequest(raw);
    if (!parsed.ok) {
      this.#respondToIssue(connection, parsed.issue);
      return;
    }
    const request = parsed.request;
    try {
      send(connection, await this.#invoke(connection, record, request));
    } catch (error) {
      const name = error instanceof Error ? error.name : "Error";
      const code: WsErrorCode = isWsErrorCode(name) ? name : "internal_error";
      const message = code === "internal_error" ? "Request failed" : error instanceof Error ? error.message : name;
      send(connection, { type: "response", id: request.id, ok: false, error: { code, message } });
    }
  }

  #respondToIssue(connection: Connection, issue: WsRequestIssue): void {
    if (issue.kind === "malformed") {
      send(connection, { type: "event", event: "protocol_error", message: issue.message });
      return;
    }
    if (issue.kind === "unknown_method") {
      send(connection, {
        type: "response",
        id: issue.id,
        ok: false,
        error: { code: "unknown_method", message: `Unknown method ${issue.method}` },
      });
      return;
    }
    send(connection, {
      type: "response",
      id: issue.id,
      ok: false,
      error: { code: "invalid_params", message: issue.message },
    });
  }

  async #invoke(
    socket: Connection,
    record: ConnectionState | undefined,
    request: WsRequestFrame,
  ): Promise<WsOkResponse> {
    // A btw binding whose side session has since been deleted resolves to nothing: every request against it
    // (submit, abort, entries, watch, and a re-btw) fails instead of silently targeting the root session.
    if (record?.binding.kind === "btw" && !(await this.#isBtwSession(record.binding.session))) {
      throw new UnknownSessionError();
    }
    switch (request.method) {
      case "submit":
        return {
          type: "response",
          id: request.id,
          ok: true,
          method: "submit",
          value: await this.#submit(socket, record, request.params),
        };
      case "entries":
        return {
          type: "response",
          id: request.id,
          ok: true,
          method: "entries",
          value: await this.#entries(socket, request.params),
        };
      case "btw":
        return {
          type: "response",
          id: request.id,
          ok: true,
          method: "btw",
          value: await this.#btw(socket, record, request.params),
        };
      case "abort":
        return {
          type: "response",
          id: request.id,
          ok: true,
          method: "abort",
          value: await this.#abort(socket, request.params),
        };
      case "watch":
        return {
          type: "response",
          id: request.id,
          ok: true,
          method: "watch",
          value: await this.#rewatch(socket, request.params),
        };
      case "conclude":
        return {
          type: "response",
          id: request.id,
          ok: true,
          method: "conclude",
          value: await this.#concludeDiscussion(socket, record, request.params),
        };
    }
  }

  async #submit(socket: Connection, record: ConnectionState | undefined, params: WsParams<"submit">) {
    const identity = record?.identity;
    if (identity === undefined || identityExpired(identity, Date.now())) throw new SubmitForbiddenError();
    const canSubmit = this.#canSubmit;
    if (canSubmit && !(await canSubmit(identity))) throw new SubmitForbiddenError();
    if (this.#detached(socket, record)) throw new SubmitForbiddenError();
    await this.#assertSendAllowed?.(identity);
    if (this.#detached(socket, record)) throw new SubmitForbiddenError();
    const submitRoute = this.#submitRoute;
    const options: PiSubmitOptions = {
      ...(params.operationId === undefined ? {} : { operationId: params.operationId }),
      whenBusy: "reject",
    };
    const receipt = submitRoute
      ? await submitRoute(this.#sessionHandle(socket), params.input, options)
      : await this.#sessionHandle(socket).submit(params.input, options);
    return { operationId: receipt.operationId, session: receipt.session };
  }

  async #abort(socket: Connection, _params: WsParams<"abort">) {
    return { aborted: await this.#sessionHandle(socket).abort() };
  }

  async #concludeDiscussion(socket: Connection, record: ConnectionState | undefined, _params: WsParams<"conclude">) {
    const identity = record?.identity;
    if (identity === undefined || identityExpired(identity, Date.now())) throw new SubmitForbiddenError();
    const canSubmit = this.#canSubmit;
    if (canSubmit && !(await canSubmit(identity))) throw new SubmitForbiddenError();
    if (this.#detached(socket, record)) throw new SubmitForbiddenError();
    const concludePort = this.#conclude;
    if (!concludePort) throw new SubmitForbiddenError();
    await concludePort();
    return { concluded: true };
  }

  async #btw(socket: Connection, record: ConnectionState | undefined, params: WsParams<"btw">) {
    let session: string;
    if (params.session === undefined) {
      if (record?.identity === undefined || identityExpired(record.identity, Date.now())) {
        throw new SubmitForbiddenError();
      }
      const openBtw = this.#openBtw;
      if (!openBtw) throw new SubmitForbiddenError();
      const canSubmit = this.#canSubmit;
      if (canSubmit && !(await canSubmit(record.identity))) throw new SubmitForbiddenError();
      if (this.#detached(socket, record)) throw new SubmitForbiddenError();
      await this.#assertSendAllowed?.(record.identity);
      if (this.#detached(socket, record)) throw new SubmitForbiddenError();
      session = await openBtw();
    } else {
      if (!(await this.#isBtwSession(params.session))) throw new UnknownSessionError();
      session = params.session;
    }
    if (record) {
      record.binding = bindBtw(session);
      this.#persist(socket, record);
    }
    await this.#watchOrClose(socket);
    return { session };
  }

  async #rewatch(socket: Connection, params: WsParams<"watch">) {
    await this.#watchOrClose(socket, params.from === undefined ? {} : { from: entryIdOf(params.from) });
    return null;
  }

  async #entries(socket: Connection, params: WsParams<"entries">) {
    const query = params.query;
    return await this.#sessionHandle(socket).entries(
      {
        ...(query.minEntryId === undefined ? {} : { minEntryId: entryIdOf(query.minEntryId) }),
        ...(query.maxEntryId === undefined ? {} : { maxEntryId: entryIdOf(query.maxEntryId) }),
        ...(query.order === undefined ? {} : { order: query.order }),
      } satisfies Omit<EntryQuery, "conversationId">,
      Math.min(params.limit, MAX_ENTRIES_LIMIT),
    );
  }

  #sessionHandle(socket: Connection): PiSession {
    return this.#harness.session(sessionOf(this.#connections.get(socket)?.binding ?? UNBOUND));
  }

  // Teardown (refuse, revoke, disconnect, close) can happen during the awaits above; submits and forks may only
  // proceed while the record that revalidated is still attached.
  #detached(socket: Connection, record: ConnectionState | undefined): boolean {
    return record !== undefined && this.#connections.get(socket) !== record;
  }

  async #isBtwSession(session: string): Promise<boolean> {
    const sessions = await this.#harness.sessions.list();
    return sessions.some((info) => info.id === session && info.parent === ROOT_SESSION);
  }
}
