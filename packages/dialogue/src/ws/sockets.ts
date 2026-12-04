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
import { DialogueInputSchema } from "@socrates/contract";
import { entryIdOf, isEntryId, parseClientMessage } from "./protocol";
import type { ClientMessage, ConclusionKind, ServerMessage } from "@socrates/contract";
import {
  type SessionBinding,
  type SocketIdentity,
  UNBOUND,
  bindBtw,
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

const KNOWN_ERROR_NAMES = new Set([
  "ConversationBusy",
  "ActivityFinished",
  "DialogueConcluded",
  "NoConclusionProposal",
  "SubmitForbidden",
  "no_available_model",
  "NothingToFork",
  "UnknownSession",
]);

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
      const outcome = reverify ? await reverify(attachment.identity) : "member";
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

  async #shutdown(socket: Connection, code: 1008 | 1011, reason: string): Promise<void> {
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
    send(socket, { type: "error", message: "The model run failed", code: "llm_unavailable" });
    try {
      socket.setState(
        serializeAttachment({ identity: record.identity, binding: record.binding, notifiedRunFailure: failureId }),
      );
    } catch {
      // The socket already went away.
    }
  }

  async #onConnect(connection: Connection, ctx: ConnectionContext): Promise<void> {
    const authorize = this.#authorize;
    if (authorize) {
      const identity = await authorize(ctx.request);
      if (identity === null) {
        this.#refuse(connection);
        return;
      }
      const record: ConnectionState = { identity, binding: UNBOUND, watch: null, requestedGeneration: 0 };
      connection.setState(serializeAttachment(record));
      this.#connections.set(connection, record);
    }
    const conclusion = this.#conclusionOf?.() ?? "open";
    send(connection, {
      type: "hello",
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
    send(socket, { type: "view", view: last });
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
      send(socket, { type: "ops", ops: call.ops });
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
    const message = parseClientMessage(raw);
    if (message === null) {
      send(connection, { type: "error", message: "Malformed JSON" });
      return;
    }
    try {
      const result = await this.#dispatch(connection, message);
      if (message.id !== undefined) {
        send(connection, { type: "result", id: message.id, result });
      }
    } catch (error) {
      const name = error instanceof Error ? error.name : "Error";
      const known = KNOWN_ERROR_NAMES.has(name) && error instanceof Error;
      send(connection, {
        type: "error",
        ...(message.id === undefined ? {} : { id: message.id }),
        message: known ? error.message : "Request failed",
        ...(known ? { code: name } : {}),
      });
    }
  }

  async #dispatch(socket: Connection, message: ClientMessage) {
    const record = this.#connections.get(socket);
    const identity = record?.identity;
    if (record?.binding.kind === "btw" && !(await this.#isBtwSession(record.binding.session))) {
      throw new UnknownSessionError();
    }
    // Teardown (refuse, revoke, disconnect, close) can happen during the awaits below; the session is resolved from
    // the live binding, and submits and forks may only proceed while the record that revalidated is still attached.
    const handleOf = () => this.#harness.session(sessionOf(this.#connections.get(socket)?.binding ?? UNBOUND));
    const detached = () => record !== undefined && this.#connections.get(socket) !== record;
    switch (message.type) {
      case "submit": {
        if (typeof message.input !== "string") throw new Error("Invalid input");
        if (identity === undefined) throw new SubmitForbiddenError();
        const canSubmit = this.#canSubmit;
        if (canSubmit) {
          if (!(await canSubmit(identity))) throw new SubmitForbiddenError();
        }
        if (detached()) throw new SubmitForbiddenError();
        const input = DialogueInputSchema.parse({ text: message.input });
        const submitRoute = this.#submitRoute;
        if (submitRoute) {
          return await submitRoute(handleOf(), input.text, {
            ...(message.operationId ? { operationId: message.operationId } : {}),
            whenBusy: "reject",
          });
        }
        return await handleOf().submit(input.text, {
          ...(message.operationId ? { operationId: message.operationId } : {}),
          whenBusy: "reject",
        });
      }
      case "abort":
        return await handleOf().abort();
      case "conclude": {
        const conclude = this.#conclude;
        if (identity === undefined || !conclude) throw new SubmitForbiddenError();
        const canSubmit = this.#canSubmit;
        if (canSubmit) {
          if (!(await canSubmit(identity))) throw new SubmitForbiddenError();
        }
        if (detached()) throw new SubmitForbiddenError();
        await conclude();
        return true;
      }
      case "btw": {
        let session: string;
        if (message.session === undefined) {
          if (identity === undefined) throw new SubmitForbiddenError();
          const openBtw = this.#openBtw;
          if (!openBtw) throw new SubmitForbiddenError();
          const canSubmit = this.#canSubmit;
          if (canSubmit) {
            if (!(await canSubmit(identity))) throw new SubmitForbiddenError();
          }
          if (detached()) throw new SubmitForbiddenError();
          session = await openBtw();
        } else {
          if (typeof message.session !== "string" || !(await this.#isBtwSession(message.session))) {
            throw new UnknownSessionError();
          }
          session = message.session;
        }
        if (record) {
          record.binding = bindBtw(session);
          this.#persist(socket, record);
        }
        await this.#watchOrClose(socket);
        return { session };
      }
      case "watch": {
        if (message.from !== undefined && !isEntryId(message.from)) throw new Error("Invalid from");
        await this.#watchOrClose(socket, message.from === undefined ? {} : { from: message.from });
        return null;
      }
      case "entries": {
        if (!Number.isSafeInteger(message.limit) || message.limit < 1) throw new Error("Invalid limit");
        const query = entryQuery(message.query);
        return await handleOf().entries(query, Math.min(message.limit, 100));
      }
      default:
        throw new Error(`Unknown message type ${String(Reflect.get(message, "type"))}`);
    }
  }

  async #isBtwSession(session: string): Promise<boolean> {
    const sessions = await this.#harness.sessions.list();
    return sessions.some((info) => info.id === session && info.parent === ROOT_SESSION);
  }
}

function entryQuery(query: unknown): Omit<EntryQuery, "conversationId"> {
  const source = typeof query === "object" && query !== null ? query : {};
  const minEntryId = Reflect.get(source, "minEntryId");
  const maxEntryId = Reflect.get(source, "maxEntryId");
  const order = Reflect.get(source, "order");
  if (minEntryId !== undefined && !isEntryId(minEntryId)) throw new Error("Invalid minEntryId");
  if (maxEntryId !== undefined && !isEntryId(maxEntryId)) throw new Error("Invalid maxEntryId");
  if (order !== undefined && order !== "ascending" && order !== "descending") throw new Error("Invalid order");
  return {
    ...(minEntryId === undefined ? {} : { minEntryId }),
    ...(maxEntryId === undefined ? {} : { maxEntryId }),
    ...(order === undefined ? {} : { order }),
  };
}
