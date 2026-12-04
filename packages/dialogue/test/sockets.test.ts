import { ROOT_SESSION, type PiHarness } from "agents/harness/pi";
import type { Connection } from "agents/lifecycle";
import type { RegistryReader } from "@earendil-works/pi-durable";
import { describe, expect, it } from "vitest";
import { ChatSockets, type SocketIdentity } from "../src/ws/sockets";

const OPEN = 1;

type Frame = { type: string; code?: string; id?: string; ops?: unknown; view?: unknown };

class FakeSocket {
  readyState = OPEN;
  sent: Frame[] = [];
  closes: Array<{ code: number; reason: string }> = [];
  constructor(public attachment: Record<string, unknown> | null = null) {}
  get state(): unknown {
    return this.attachment;
  }
  setState(next: unknown): unknown {
    this.attachment = next as Record<string, unknown> | null;
    return next;
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data) as Frame);
  }
  close(code: number, reason: string): void {
    this.readyState = 3;
    this.closes.push({ code, reason });
  }
  frames(...types: string[]): Frame[] {
    return this.sent.filter((frame) => types.includes(frame.type));
  }
  asConnection(): Connection {
    return this as unknown as Connection;
  }
}

function deferredEnd(): { promise: Promise<{ kind: string }>; resolve: (end: { kind: string }) => void } {
  let resolve!: (end: { kind: string }) => void;
  const promise = new Promise<{ kind: string }>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

class FakeWatch {
  stopped = false;
  stopCount = 0;
  listener: ((call: { kind: string; value: unknown; ops: unknown[] }) => void) | null = null;
  readonly #resolveClosed: (end: { kind: string }) => void;
  readonly closed: Promise<{ kind: string }>;
  constructor(public value: unknown = { entries: [], before: 0 }) {
    const deferred = deferredEnd();
    this.closed = deferred.promise;
    this.#resolveClosed = deferred.resolve;
  }
  start(listener: (call: { kind: string; value: unknown; ops: unknown[] }) => void): void {
    this.listener = listener;
  }
  async stop(): Promise<void> {
    this.stopCount++;
    this.stopped = true;
    this.#resolveClosed({ kind: "stopped" });
  }
  emit(value: unknown, ops: unknown[]): void {
    this.listener?.({ kind: "value", value, ops });
  }
  end(kind: "ended" | "failed" | "aborted" = "ended"): void {
    this.#resolveClosed({ kind });
  }
}

interface HarnessOptions {
  readonly listed?: Array<{ id: string; parent?: string; busy: boolean }>;
  onWatch?: (session: string, watch: FakeWatch) => void;
  watchGate?: Promise<void>;
  /** Consumed in creation order: the nth watch creation awaits the nth gate. */
  watchGates?: Promise<void>[];
}

class FakeHarness {
  readonly visited: string[] = [];
  readonly watchRequests: Array<{ session: string; window: unknown }> = [];
  readonly watches = new Map<string, FakeWatch>();
  readonly listed: Array<{ id: string; parent?: string; busy: boolean }>;
  readonly onWatch: HarnessOptions["onWatch"];
  readonly watchGate: HarnessOptions["watchGate"];
  readonly watchGates: HarnessOptions["watchGates"];
  constructor(options: HarnessOptions = {}) {
    this.listed = options.listed ?? [];
    this.onWatch = options.onWatch;
    this.watchGate = options.watchGate;
    this.watchGates = options.watchGates;
  }
  sessions = {
    list: () => Promise.resolve(this.listed),
  };
  session(id: string) {
    this.visited.push(id);
    return {
      watch: async (window: unknown = {}) => {
        this.watchRequests.push({ session: id, window });
        await (this.watchGates ? this.watchGates.shift() : this.watchGate);
        const watch = new FakeWatch();
        this.watches.set(id, watch);
        this.onWatch?.(id, watch);
        return watch;
      },
      submit: () => Promise.resolve({ operationId: "op", session: id, accepted: true }),
      abort: () => Promise.resolve(true),
      entries: () => Promise.resolve({ items: [] }),
    };
  }
  asHarness(): PiHarness {
    return this as unknown as PiHarness;
  }
}

const REGISTRY = { snapshot: () => ({ tools: () => [] }) } as unknown as RegistryReader;

const MEMBER: SocketIdentity = { kind: "member", userId: "u1", participantId: "p1", version: 3, maySubmit: true };
const GUEST: SocketIdentity = { kind: "guest", participantId: "p1" };

type Handlers = {
  onConnect: (connection: Connection, ctx: { request: Request }) => Promise<void>;
  onMessage: (connection: Connection, message: unknown) => Promise<void>;
  onClose: (connection: Connection) => Promise<void>;
};

function handlersOf(sockets: ChatSockets): Handlers {
  return sockets.options().handlers as Handlers;
}

async function connect(sockets: ChatSockets): Promise<FakeSocket> {
  const socket = new FakeSocket();
  await handlersOf(sockets).onConnect(socket.asConnection(), { request: new Request("https://chat.example/") });
  return socket;
}

async function deliver(sockets: ChatSockets, socket: FakeSocket, message: Record<string, unknown>): Promise<void> {
  await handlersOf(sockets).onMessage(socket.asConnection(), JSON.stringify(message));
}

describe("ChatSockets connection lifecycle", () => {
  it("refuses an unauthorized connect with 1008 and never says hello", async () => {
    const sockets = new ChatSockets(new FakeHarness().asHarness(), REGISTRY, { authorize: async () => null });
    const socket = await connect(sockets);
    expect(socket.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(socket.frames("hello")).toHaveLength(0);
    expect(socket.attachment).toBeNull();
  });

  it("a member connect says hello and persists an unbound tagged attachment", async () => {
    const sockets = new ChatSockets(new FakeHarness().asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    expect(socket.frames("hello")).toHaveLength(1);
    expect(socket.attachment).toEqual({ auth: MEMBER });
  });

  it("watch sends the view once and forwards only the active watch's ops", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { type: "watch" });
    expect(socket.frames("view")).toHaveLength(1);
    expect(harness.visited).toEqual([ROOT_SESSION]);
    const watch = harness.watches.get(ROOT_SESSION);
    expect(watch).toBeDefined();
    watch?.emit({ entries: [] }, ["op-1"]);
    expect(socket.frames("ops")).toHaveLength(1);
  });

  it("a revocation push tears down the watch, the binding, and the record; later messages are refused (#595)", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, {
      authorize: async () => MEMBER,
      openBtw: () => Promise.resolve("42"),
    });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { type: "btw", id: "b1" });
    expect(socket.frames("result", "view")).toHaveLength(2);
    const watch = harness.watches.get("42");
    expect(watch).toBeDefined();

    await sockets.disconnectUser("u1");
    expect(socket.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(socket.frames("error")).toHaveLength(0);
    expect(watch?.stopped).toBe(true);
    expect(socket.attachment).toBeNull();
    watch?.emit({ entries: [] }, ["late-op"]);
    expect(socket.frames("ops")).toHaveLength(0);

    await deliver(sockets, socket, { type: "submit", id: "s1", input: "還能送嗎" });
    expect(socket.closes).toEqual([
      { code: 1008, reason: "unauthorized" },
      { code: 1008, reason: "unauthorized" },
    ]);
    expect(socket.frames("error")).toHaveLength(0);
  });

  it("a socket torn down while its submit is re-checked cannot start a run (#595/#598)", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, {
      authorize: async () => MEMBER,
      canSubmit: () => gate.then(() => true),
    });
    const socket = await connect(sockets);
    const delivering = deliver(sockets, socket, { type: "submit", id: "s1", input: "被登出後還送得出嗎" });
    await Promise.resolve();
    expect(harness.visited).toEqual([]);
    await sockets.disconnectUser("u1");
    release();
    await delivering;
    expect(socket.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(harness.visited).toEqual([]);
    expect(socket.sent.some((frame) => frame.type === "result" && frame.id === "s1")).toBe(false);
  });

  it("notifyRunFailure skips detached sockets", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { type: "watch" });
    expect(socket.frames("view")).toHaveLength(1);
    handlersOf(sockets).onClose(socket.asConnection());
    await Promise.resolve();
    sockets.notifyRunFailure(ROOT_SESSION, "job-1");
    expect(socket.frames("error")).toHaveLength(0);
  });

  it("messages to a bound-but-deleted btw session are rejected as UnknownSession (#595)", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { type: "btw", id: "b1", session: "42" });
    expect(socket.frames("error")).toHaveLength(0);

    harness.listed.length = 0;
    await deliver(sockets, socket, { type: "submit", id: "s1", input: "副視窗還活著嗎" });
    const error = socket.frames("error").at(-1);
    expect(error).toMatchObject({ type: "error", id: "s1", code: "UnknownSession" });
    expect(harness.visited.filter((id) => id === "42")).toHaveLength(1);
  });

  it("a superseded watch cannot clobber the newer watch's stream (#598)", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { type: "watch" });
    const first = harness.watches.get(ROOT_SESSION);
    expect(first).toBeDefined();
    await deliver(sockets, socket, { type: "watch", from: 2 });
    const second = harness.watches.get(ROOT_SESSION);
    expect(second).toBeDefined();
    expect(first?.stopped).toBe(true);
    expect(socket.frames("view")).toHaveLength(2);

    first?.emit({ entries: [] }, ["stale-op"]);
    expect(socket.frames("ops")).toHaveLength(0);

    second?.emit({ entries: [] }, ["fresh-op"]);
    expect(socket.frames("ops")).toHaveLength(1);
    expect(socket.frames("ops").at(-1)).toMatchObject({ ops: ["fresh-op"] });

    first?.end("ended");
    await Promise.resolve();
    expect(socket.frames("view")).toHaveLength(2);
    expect(harness.watches.size).toBe(1);
  });

  it("a watch created after its socket was dropped is stopped instead of leaked (#598)", async () => {
    let release!: () => void;
    const gate = new Promise<void>((res) => {
      release = res;
    });
    const harness = new FakeHarness({ watchGate: gate });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    const watching = deliver(sockets, socket, { type: "watch" });
    await Promise.resolve();
    handlersOf(sockets).onClose(socket.asConnection());
    await Promise.resolve();
    release();
    await watching;
    expect(harness.watches.get(ROOT_SESSION)?.stopCount).toBe(1);
  });

  it("an out-of-order watch creation cannot clobber the newer watch's stream (#598)", async () => {
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    const created: FakeWatch[] = [];
    const harness = new FakeHarness({
      watchGates: [new Promise<void>((res) => (releaseFirst = res)), new Promise<void>((res) => (releaseSecond = res))],
      onWatch: (_session, watch) => created.push(watch),
    });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    const first = deliver(sockets, socket, { type: "watch", id: "w1" });
    const second = deliver(sockets, socket, { type: "watch", id: "w2" });
    await Promise.resolve();
    releaseSecond();
    releaseFirst();
    await Promise.all([first, second]);

    expect(created).toHaveLength(2);
    // The newer creation's shorter gate resolves first, so creation order is [current, late].
    const [current, late] = created as [FakeWatch, FakeWatch];
    expect(late.stopCount).toBe(1);
    expect(current.stopCount).toBe(0);
    expect(socket.frames("view").at(-1)).toMatchObject({ type: "view" });

    late.emit({ entries: [] }, ["stale-op"]);
    current.emit({ entries: [] }, ["fresh-op"]);
    expect(socket.frames("ops").at(-1)).toMatchObject({ ops: ["fresh-op"] });
  });

  it("a watch resolving before a newer rebinding watch stops instead of streaming the old session (#598)", async () => {
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const harness = new FakeHarness({
      listed: [{ id: "42", parent: ROOT_SESSION, busy: false }],
      watchGates: [new Promise<void>((res) => (releaseFirst = res)), new Promise<void>((res) => (releaseSecond = res))],
    });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    const stale = deliver(sockets, socket, { type: "watch", id: "w1" });
    expect(harness.visited).toEqual([ROOT_SESSION]);
    const rebind = deliver(sockets, socket, { type: "btw", id: "b1", session: "42" });
    await flush();
    expect(harness.visited).toEqual([ROOT_SESSION, "42"]);
    // The stale root watch resolves while the rebinding watch is still being created: it must stop instead of
    // installing session A's view on a socket the client already bound to "42".
    releaseFirst();
    await flush();
    expect(socket.frames("view")).toHaveLength(0);
    releaseSecond();
    await Promise.all([stale, rebind]);
    expect(socket.frames("view")).toHaveLength(1);
    expect(socket.frames("result").some((frame) => frame.id === "b1")).toBe(true);
    expect(harness.watches.get(ROOT_SESSION)?.stopped).toBe(true);
    const btwWatch = harness.watches.get("42");
    expect(btwWatch?.stopped).toBe(false);
    harness.watches.get(ROOT_SESSION)?.emit({ entries: [] }, ["stale-op"]);
    btwWatch?.emit({ entries: [] }, ["fresh-op"]);
    expect(socket.frames("ops").at(-1)).toMatchObject({ ops: ["fresh-op"] });
  });

  it("an installed watch ending while a newer watch is in flight does not re-watch (#598)", async () => {
    let releaseSecond!: () => void;
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const harness = new FakeHarness({
      listed: [{ id: "42", parent: ROOT_SESSION, busy: false }],
      watchGates: [Promise.resolve(), new Promise<void>((res) => (releaseSecond = res))],
    });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { type: "watch" });
    const rootWatch = harness.watches.get(ROOT_SESSION);
    expect(rootWatch).toBeDefined();
    const rebind = deliver(sockets, socket, { type: "btw", id: "b1", session: "42" });
    await flush();
    expect(harness.watchRequests).toEqual([
      { session: ROOT_SESSION, window: {} },
      { session: "42", window: {} },
    ]);
    // The root watch fails while the rebinding watch is still being created: its end must not spawn a duplicate
    // re-watch (which would resume session "42" from the root session's entry ids and strip the in-flight
    // request's generation), and nothing may install until the newer watch resolves.
    rootWatch?.end("failed");
    await flush();
    expect(harness.watchRequests).toHaveLength(2);
    expect(socket.frames("view")).toHaveLength(1);
    releaseSecond();
    await Promise.all([rebind]);
    expect(harness.watchRequests).toHaveLength(2);
    expect(harness.watches.get("42")?.stopped).toBe(false);
    // One install view from the original root watch, one from the rebinding watch.
    expect(socket.frames("view")).toHaveLength(2);
    expect(socket.frames("result").some((frame) => frame.id === "b1")).toBe(true);
    harness.watches.get("42")?.emit({ entries: [] }, ["fresh-op"]);
    expect(socket.frames("ops").at(-1)).toMatchObject({ ops: ["fresh-op"] });
  });

  it("an installed watch streams no ops while a newer rebinding watch is in flight (#598)", async () => {
    let releaseSecond!: () => void;
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const harness = new FakeHarness({
      listed: [{ id: "42", parent: ROOT_SESSION, busy: false }],
      watchGates: [Promise.resolve(), new Promise<void>((res) => (releaseSecond = res))],
    });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { type: "watch" });
    const rootWatch = harness.watches.get(ROOT_SESSION);
    expect(rootWatch).toBeDefined();
    const rebind = deliver(sockets, socket, { type: "btw", id: "b1", session: "42" });
    await flush();
    expect(harness.watchRequests).toEqual([
      { session: ROOT_SESSION, window: {} },
      { session: "42", window: {} },
    ]);
    // The installed root watch keeps streaming while the rebinding watch is being created: its ops must not reach
    // a socket the client has already bound to "42" — the requested-generation guard stops it instead.
    rootWatch?.emit({ entries: [] }, ["stale-op"]);
    expect(socket.frames("ops")).toHaveLength(0);
    expect(rootWatch?.stopped).toBe(true);
    releaseSecond();
    await Promise.all([rebind]);
    expect(socket.frames("view")).toHaveLength(2);
    expect(harness.watches.get("42")?.stopped).toBe(false);
    harness.watches.get("42")?.emit({ entries: [] }, ["fresh-op"]);
    expect(socket.frames("ops").at(-1)).toMatchObject({ ops: ["fresh-op"] });
  });

  it("disconnectUser shuts down only that member's sockets", async () => {
    const harness = new FakeHarness();
    const identities: SocketIdentity[] = [];
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, {
      authorize: async () => {
        const identity =
          identities.length === 0 ? MEMBER : identities.length === 1 ? { ...MEMBER, userId: "u2" } : GUEST;
        identities.push(identity);
        return identity;
      },
    });
    const mine = await connect(sockets);
    const other = await connect(sockets);
    const guest = await connect(sockets);
    await deliver(sockets, mine, { type: "watch" });
    const watch = harness.watches.get(ROOT_SESSION);
    await sockets.disconnectUser("u1");
    expect(mine.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(watch?.stopped).toBe(true);
    expect(other.closes).toHaveLength(0);
    expect(guest.closes).toHaveLength(0);
  });

  it("reattach restores identity and binding from the persisted attachment", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = new FakeSocket({
      auth: { kind: "member", userId: "u1", participantId: "p1", version: 3, maySubmit: true },
      session: "42",
    });
    await sockets.reattach([socket.asConnection()], () => "member");
    expect(harness.visited).toEqual(["42"]);
    expect(socket.frames("view")).toHaveLength(1);
  });

  it("reattach refuses legacy flat member attachments instead of guessing capabilities", async () => {
    const sockets = new ChatSockets(new FakeHarness().asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = new FakeSocket({ auth: { userId: "u1", participantId: "p1", version: 3 }, session: "42" });
    await sockets.reattach([socket.asConnection()]);
    expect(socket.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
  });

  it("reattach refuses revoked sockets and sockets without a parsable attachment", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const revoked = new FakeSocket({ auth: MEMBER });
    const anonymous = new FakeSocket(null);
    await sockets.reattach([revoked.asConnection(), anonymous.asConnection()], () => "revoked");
    expect(revoked.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(anonymous.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(harness.visited).toHaveLength(0);
  });

  it("notifyRunFailure reaches exactly the sockets bound to the session and dedupes per failure", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const root = await connect(sockets);
    const side = await connect(sockets);
    await deliver(sockets, side, { type: "btw", id: "b1", session: "42" });

    sockets.notifyRunFailure(ROOT_SESSION, "job-1");
    expect(root.frames("error")).toHaveLength(1);
    expect(side.frames("error")).toHaveLength(0);

    sockets.notifyRunFailure(ROOT_SESSION, "job-1");
    expect(root.frames("error")).toHaveLength(1);
    sockets.notifyRunFailure(ROOT_SESSION, "job-2");
    expect(root.frames("error")).toHaveLength(2);
  });
});
