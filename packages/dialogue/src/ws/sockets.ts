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
import { type PiHarness, type PiReceipt, type PiSession, type PiSubmitOptions, ROOT_SESSION } from "agents/harness/pi";
import type { UserInput } from "@earendil-works/pi-durable";
import { DialogueInputSchema } from "@socrates/contract";
import { entryIdOf, isEntryId, parseClientMessage } from "./protocol";
import type { ClientMessage, ServerMessage } from "@socrates/contract";

export interface SocketIdentity {
  userId: string | null;
  participantId: string;
  version: number | null;
}

export type Authorize = (request: Request) => Promise<SocketIdentity | null>;
export type ReverifyOutcome = "member" | "revoked" | "error";
export type Reverify = (identity: SocketIdentity) => Promise<ReverifyOutcome>;
export type Revalidate = (identity: SocketIdentity) => Promise<ReverifyOutcome>;
export type CanSubmit = (identity: SocketIdentity) => boolean | Promise<boolean>;
export type SubmitRoute = (handle: PiSession, input: UserInput, options: PiSubmitOptions) => Promise<PiReceipt>;
export type OpenBtw = () => Promise<string>;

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

function isSocketIdentity(value: unknown): value is SocketIdentity {
  if (typeof value !== "object" || value === null) return false;
  const userId = Reflect.get(value, "userId");
  const participantId = Reflect.get(value, "participantId");
  const version = Reflect.get(value, "version");
  return (
    (typeof userId === "string" || userId === null) &&
    typeof participantId === "string" &&
    (version === null || Number.isInteger(version))
  );
}

const KNOWN_ERROR_NAMES = new Set([
  "ConversationBusy",
  "ActivityFinished",
  "SubmitForbidden",
  "no_available_model",
  "NothingToFork",
  "UnknownSession",
]);

type SocketState = { auth?: SocketIdentity; session?: string; notifiedRunFailure?: string };

function readSocketState(value: unknown): SocketState {
  if (typeof value !== "object" || value === null) return {};
  const auth = Reflect.get(value, "auth");
  const session = Reflect.get(value, "session");
  const notifiedRunFailure = Reflect.get(value, "notifiedRunFailure");
  const state: SocketState = {};
  if (isSocketIdentity(auth)) state.auth = auth;
  if (typeof session === "string") state.session = session;
  if (typeof notifiedRunFailure === "string") state.notifiedRunFailure = notifiedRunFailure;
  return state;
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
  readonly #revalidate?: Revalidate;
  readonly #watches = new Map<WebSocket, ConversationWatch>();
  readonly #authorized = new Map<Connection, SocketIdentity>();
  readonly #sessions = new Map<WebSocket, string>();
  readonly #recentRunFailure?: (session: string) => string | undefined;

  constructor(
    harness: PiHarness,
    registry: RegistryReader,
    authorize?: Authorize,
    submitRoute?: SubmitRoute,
    canSubmit?: CanSubmit,
    openBtw?: OpenBtw,
    revalidate?: Revalidate,
    recentRunFailure?: (session: string) => string | undefined,
  ) {
    this.#harness = harness;
    this.#registry = registry;
    this.#authorize = authorize;
    this.#submitRoute = submitRoute;
    this.#canSubmit = canSubmit;
    this.#openBtw = openBtw;
    this.#revalidate = revalidate;
    this.#recentRunFailure = recentRunFailure;
  }

  options(): WebSocketsOptions {
    return {
      handlers: {
        onConnect: (connection, ctx) => this.#onConnect(connection, ctx),
        onMessage: (connection, message) => this.#onMessage(connection, message),
        onClose: (connection) => void this.#unwatch(connection),
        onError: (connection) => void this.#unwatch(connection),
      },
    };
  }

  async reattach(connections: Iterable<Connection>, reverify?: Reverify): Promise<void> {
    for (const connection of connections) {
      const { auth, session } = readSocketState(connection.state);
      const identity = isSocketIdentity(auth) ? auth : null;
      if (identity === null) {
        this.#refuse(connection);
        continue;
      }
      const verify = reverify;
      let outcome: ReverifyOutcome = "member";
      if (verify) {
        outcome = await verify(identity);
        if (outcome === "revoked") {
          this.#refuse(connection);
          continue;
        }
      }
      if (outcome === "error") {
        this.#unavailable(connection);
        continue;
      }
      this.#authorized.set(connection, identity);
      if (session !== undefined) this.#sessions.set(connection, session);
      await this.#watchOrClose(connection);
    }
  }

  #unavailable(socket: Connection): void {
    this.#authorized.delete(socket);
    void this.#unwatch(socket);
    try {
      socket.close(1011, "verification unavailable");
    } catch {
      // Already closed.
    }
  }

  #refuse(socket: Connection): void {
    this.#authorized.delete(socket);
    try {
      socket.close(1008, "unauthorized");
    } catch {
      // Already closed.
    }
  }

  async disconnectUser(userId: string): Promise<void> {
    for (const [socket, identity] of this.#authorized) {
      if (identity.userId !== userId) continue;
      this.#refuse(socket);
      await this.#unwatch(socket);
    }
  }

  notifyRunFailure(session: string, failureId: string): void {
    for (const socket of this.#authorized.keys()) {
      if (this.#sessionOf(socket) !== session) continue;
      this.#sendRunFailure(socket, failureId);
    }
  }

  #sendRunFailure(socket: Connection, failureId: string): void {
    const state = readSocketState(socket.state);
    if (socket.readyState !== OPEN || state.notifiedRunFailure === failureId) return;
    send(socket, { type: "error", message: "The model run failed", code: "llm_unavailable" });
    socket.setState({ ...state, notifiedRunFailure: failureId } satisfies SocketState);
  }

  #sessionOf(socket: WebSocket): string {
    return this.#sessions.get(socket) ?? ROOT_SESSION;
  }

  async #isBtwSession(session: string): Promise<boolean> {
    const sessions = await this.#harness.sessions.list();
    return sessions.some((info) => info.id === session && info.parent === ROOT_SESSION);
  }

  #bind(connection: Connection, session: string): void {
    this.#sessions.set(connection, session);
    connection.setState({ ...readSocketState(connection.state), session } satisfies SocketState);
  }

  async #onConnect(connection: Connection, ctx: ConnectionContext): Promise<void> {
    const authorize = this.#authorize;
    if (authorize) {
      const identity = await authorize(ctx.request);
      if (!identity) {
        this.#refuse(connection);
        return;
      }
      connection.setState({ auth: identity } satisfies SocketState);
      this.#authorized.set(connection, identity);
    }
    send(connection, {
      type: "hello",
      tools: this.#registry
        .snapshot()
        .tools()
        .map(({ tool }) => ({ name: tool.name, description: tool.description })),
    });
  }

  async #watch(socket: Connection, window: ConversationWindow = {}): Promise<void> {
    const watch = await this.#harness.session(this.#sessionOf(socket)).watch(window);
    if (socket.readyState !== OPEN) {
      await watch.stop();
      return;
    }
    const previous = this.#watches.get(socket);
    this.#watches.set(socket, watch);
    void previous?.stop();
    let last = watch.value;
    send(socket, { type: "view", view: last });
    const failureId = this.#recentRunFailure?.(this.#sessionOf(socket));
    if (failureId) this.#sendRunFailure(socket, failureId);
    watch.start(async (call) => {
      if (call.kind !== "value") return;
      if (socket.readyState !== OPEN) {
        void this.#unwatch(socket);
        return;
      }
      last = call.value;
      send(socket, { type: "ops", ops: call.ops });
    });
    void watch.closed.then((end) => this.#ended(socket, watch, end, last));
  }

  async #ended(socket: Connection, watch: ConversationWatch, end: WatchEnd, last: ConversationView): Promise<void> {
    if (end.kind === "stopped" || end.kind === "aborted") return;
    if (this.#watches.get(socket) !== watch) return;
    this.#watches.delete(socket);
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

  async #unwatch(socket: Connection): Promise<void> {
    this.#authorized.delete(socket);
    this.#sessions.delete(socket);
    const watch = this.#watches.get(socket);
    if (!watch) return;
    this.#watches.delete(socket);
    await watch.stop();
  }

  async #onMessage(connection: Connection, raw: WebSocketMessage): Promise<void> {
    if (typeof raw !== "string") return;
    const identity = this.#authorized.get(connection);
    if (this.#authorize && !identity) {
      this.#refuse(connection);
      return;
    }
    const revalidate = this.#revalidate;
    if (revalidate && identity) {
      const outcome = await revalidate(identity);
      if (outcome === "error") {
        this.#unavailable(connection);
        return;
      }
      if (outcome === "revoked") {
        this.#refuse(connection);
        return;
      }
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
    const handle = this.#harness.session(this.#sessionOf(socket));
    switch (message.type) {
      case "submit": {
        if (typeof message.input !== "string") throw new Error("Invalid input");
        const identity = this.#authorized.get(socket);
        if (identity === undefined) throw new SubmitForbiddenError();
        const canSubmit = this.#canSubmit;
        if (canSubmit) {
          if (!(await canSubmit(identity))) throw new SubmitForbiddenError();
        }
        const input = DialogueInputSchema.parse({ text: message.input });
        const submitRoute = this.#submitRoute;
        if (submitRoute) {
          return await submitRoute(handle, input.text, {
            ...(message.operationId ? { operationId: message.operationId } : {}),
            whenBusy: "reject",
          });
        }
        return await handle.submit(input.text, {
          ...(message.operationId ? { operationId: message.operationId } : {}),
          whenBusy: "reject",
        });
      }
      case "abort":
        return await handle.abort();
      case "btw": {
        let session: string;
        if (message.session === undefined) {
          const identity = this.#authorized.get(socket);
          if (identity === undefined) throw new SubmitForbiddenError();
          const openBtw = this.#openBtw;
          if (!openBtw) throw new SubmitForbiddenError();
          const canSubmit = this.#canSubmit;
          if (canSubmit) {
            if (!(await canSubmit(identity))) throw new SubmitForbiddenError();
          }
          session = await openBtw();
        } else {
          if (typeof message.session !== "string" || !(await this.#isBtwSession(message.session))) {
            throw new UnknownSessionError();
          }
          session = message.session;
        }
        this.#bind(socket, session);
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
        return await handle.entries(query, Math.min(message.limit, 100));
      }
      default:
        throw new Error(`Unknown message type ${String(Reflect.get(message, "type"))}`);
    }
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
