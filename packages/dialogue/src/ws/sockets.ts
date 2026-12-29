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
export interface SubmitContext {
  readonly openingPromptIndex?: number;
}
export type SubmitRoute = (
  handle: PiSession,
  input: UserInput,
  options: PiSubmitOptions,
  context?: SubmitContext,
) => Promise<PiReceipt>;
export type OpenBtw = () => Promise<string>;
export type Conclude = () => Promise<number>;
export type ConclusionOf = () => ConclusionKind;

export interface ChatSocketsPorts {
  readonly authorize?: Authorize;
  readonly submitRoute?: SubmitRoute;
  readonly canSubmit?: CanSubmit;
  readonly openBtw?: OpenBtw;
  readonly recentRunFailure?: (session: string) => string | undefined;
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
  } catch {}
}

export class ChatSockets {
  readonly #harness: PiHarness;
  readonly #registry: RegistryReader;
  readonly #authorize?: Authorize;
  readonly #submitRoute?: SubmitRoute;
  readonly #canSubmit?: CanSubmit;
  readonly #openBtw?: OpenBtw;
  readonly #conclude?: Conclude;
  readonly #conclusionOf?: ConclusionOf;

  readonly #recentRunFailure?: (session: string) => string | undefined;
  readonly #connectionsOf?: () => Iterable<Connection>;
  readonly #connections = new Map<Connection, ConnectionState>();
  #watchGeneration = 0;
  #destroyed = false;

  constructor(harness: PiHarness, registry: RegistryReader, ports: ChatSocketsPorts = {}) {
    this.#harness = harness;
    this.#registry = registry;
    this.#authorize = ports.authorize;
    this.#submitRoute = ports.submitRoute;
    this.#canSubmit = ports.canSubmit;
    this.#openBtw = ports.openBtw;
    this.#recentRunFailure = ports.recentRunFailure;
    this.#connectionsOf = ports.connectionsOf;
    this.#conclude = ports.conclude;
    this.#conclusionOf = ports.conclusionOf;
  }

  destroy(): void {
    this.#destroyed = true;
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
    } catch {}
    try {
      socket.close(code, reason);
    } catch {}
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

  async disconnectAll(): Promise<void> {
    const closed = new Set<Connection>();
    for (const [socket] of [...this.#connections]) {
      closed.add(socket);
      await this.#shutdown(socket, 1008, "unauthorized");
    }
    for (const socket of this.#connectionsOf?.() ?? []) {
      if (closed.has(socket)) continue;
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
    } catch {}
  }

  notifySettled(session: string, operationId: string, outcome: WsSettledOutcome): void {
    for (const [socket, record] of this.#connections) {
      if (sessionOf(record.binding) !== session) continue;
      send(socket, { type: "event", event: "settled", operationId, session, outcome });
    }
  }

  async #onConnect(connection: Connection, ctx: ConnectionContext): Promise<void> {
    if (this.#destroyed) {
      connection.close(1008, "unauthorized");
      return;
    }
    if (!requestedProtocols(ctx.request).has(SOCRATES_WS_PROTOCOL)) {
      connection.close(WS_PROTOCOL_MISMATCH_CLOSE, WS_PROTOCOL_MISMATCH_REASON);
      return;
    }
    const authorize = this.#authorize;
    if (authorize) {
      const identity = await authorize(ctx.request);
      if (this.#destroyed || identity === null) {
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
    if (this.#destroyed) return;
    const record = this.#connections.get(socket);
    if (!record) return;
    if (this.#destroyed) return;
    const generation = ++this.#watchGeneration;
    record.requestedGeneration = generation;
    const handle = await this.#harness.session(sessionOf(record.binding)).watch(window);
    if (this.#connections.get(socket) !== record || socket.readyState !== OPEN) {
      await handle.stop();
      return;
    }
    if (record.requestedGeneration !== generation) {
      await handle.stop();
      return;
    }
    const previous = record.watch;
    record.watch = { generation, handle };
    void previous?.handle.stop();
    let last = handle.value;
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
      } catch {}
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
    } catch {}
  }

  async #onMessage(connection: Connection, raw: WebSocketMessage): Promise<void> {
    if (this.#destroyed) return;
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
    if (this.#destroyed) throw new SubmitForbiddenError();
    if (record?.binding.kind === "btw" && !(await this.#isBtwSession(record.binding.session))) {
      throw new UnknownSessionError();
    }
    if (this.#destroyed) throw new SubmitForbiddenError();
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
    if (this.#destroyed) throw new SubmitForbiddenError();
    if (this.#detached(socket, record)) throw new SubmitForbiddenError();
    const submitRoute = this.#submitRoute;
    const options: PiSubmitOptions = {
      ...(params.operationId === undefined ? {} : { operationId: params.operationId }),
      whenBusy: "reject",
    };
    const context: SubmitContext = {
      ...(params.openingPromptIndex === undefined ? {} : { openingPromptIndex: params.openingPromptIndex }),
    };
    const receipt = submitRoute
      ? await submitRoute(this.#sessionHandle(socket), params.input, options, context)
      : await this.#sessionHandle(socket).submit(params.input, options);
    return { operationId: receipt.operationId, session: receipt.session };
  }

  async #abort(socket: Connection, _params: WsParams<"abort">) {
    if (this.#destroyed) throw new SubmitForbiddenError();
    await this.#sessionHandle(socket).abort();
    return { aborted: true };
  }

  async #concludeDiscussion(socket: Connection, record: ConnectionState | undefined, _params: WsParams<"conclude">) {
    const identity = record?.identity;
    if (identity === undefined || identityExpired(identity, Date.now())) throw new SubmitForbiddenError();
    const canSubmit = this.#canSubmit;
    if (canSubmit && !(await canSubmit(identity))) throw new SubmitForbiddenError();
    if (this.#destroyed) throw new SubmitForbiddenError();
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
      if (this.#destroyed) throw new SubmitForbiddenError();
      if (this.#detached(socket, record)) throw new SubmitForbiddenError();
      session = await openBtw();
    } else {
      if (this.#destroyed) throw new SubmitForbiddenError();
      if (!(await this.#isBtwSession(params.session))) throw new UnknownSessionError();
      session = params.session;
    }
    if (this.#destroyed) throw new SubmitForbiddenError();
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
    if (this.#destroyed) throw new SubmitForbiddenError();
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

  #detached(socket: Connection, record: ConnectionState | undefined): boolean {
    return record !== undefined && this.#connections.get(socket) !== record;
  }

  async #isBtwSession(session: string): Promise<boolean> {
    if (this.#destroyed) return false;
    const sessions = await this.#harness.sessions.list();
    return sessions.some((info) => info.id === session && info.parent === ROOT_SESSION);
  }
}
