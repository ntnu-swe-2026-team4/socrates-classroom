import { ROOT_SESSION, type PiHarness } from "agents/harness/pi";
import type { Connection } from "agents/lifecycle";
import type { RegistryReader } from "@earendil-works/pi-durable";
import { SOCRATES_WS_PROTOCOL, type ServerMessage, type WsRequestFrame } from "@socrates/contract";
import { describe, expect, it } from "vitest";
import { ChatSockets, type SocketIdentity } from "../src/ws/sockets";

const OPEN = 1;

type Frame = ServerMessage;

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
  frames(...kinds: string[]): Frame[] {
    return this.sent.filter((frame) =>
      kinds.includes(frame.type === "event" ? frame.event : frame.ok ? "result" : "error"),
    );
  }
  errorOf(id: string): Frame | undefined {
    return this.sent.find((frame) => frame.type === "response" && !frame.ok && frame.id === id);
  }
  responseOf(id: string): Frame | undefined {
    return this.sent.find((frame) => frame.type === "response" && frame.ok && frame.id === id);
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
      abort: () => Promise.resolve({ withdrawn: [] }),
      entries: () => Promise.resolve({ items: [] }),
    };
  }
  asHarness(): PiHarness {
    return this as unknown as PiHarness;
  }
}

const REGISTRY = { snapshot: () => ({ tools: () => [] }) } as unknown as RegistryReader;

const LIVE_UNTIL = Date.now() + 3_600_000;

const MEMBER: SocketIdentity = {
  kind: "member",
  userId: "u1",
  participantId: "p1",
  version: 3,
  expiresAt: LIVE_UNTIL,
  maySubmit: true,
};
const GUEST: SocketIdentity = { kind: "guest", participantId: "p1" };

type Handlers = {
  onConnect: (connection: Connection, ctx: { request: Request }) => Promise<void>;
  onMessage: (connection: Connection, message: unknown) => Promise<void>;
  onClose: (connection: Connection) => Promise<void>;
};

function handlersOf(sockets: ChatSockets): Handlers {
  return sockets.options().handlers as Handlers;
}

const UPGRADE_REQUEST = new Request("https://chat.example/", {
  headers: { "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL },
});

async function connect(sockets: ChatSockets): Promise<FakeSocket> {
  const socket = new FakeSocket();
  await handlersOf(sockets).onConnect(socket.asConnection(), { request: UPGRADE_REQUEST });
  return socket;
}

async function deliver(sockets: ChatSockets, socket: FakeSocket, message: WsRequestFrame): Promise<void> {
  await handlersOf(sockets).onMessage(socket.asConnection(), JSON.stringify(message));
}

const WATCH: WsRequestFrame = { id: "w", method: "watch", params: {} };

describe("ChatSockets connection lifecycle", () => {
  it("refuses an unauthorized connect with 1008 and never says hello", async () => {
    const sockets = new ChatSockets(new FakeHarness().asHarness(), REGISTRY, { authorize: async () => null });
    const socket = await connect(sockets);
    expect(socket.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(socket.frames("hello")).toHaveLength(0);
    expect(socket.attachment).toBeNull();
  });

  it("refuses a connect torn down during authorization with 1008 and never says hello", async () => {
    let release!: (identity: SocketIdentity) => void;
    const authorization = new Promise<SocketIdentity>((resolve) => {
      release = resolve;
    });
    const sockets = new ChatSockets(new FakeHarness().asHarness(), REGISTRY, { authorize: () => authorization });
    const socket = new FakeSocket();
    const pending = handlersOf(sockets).onConnect(socket.asConnection(), { request: UPGRADE_REQUEST });
    sockets.destroy();
    release(MEMBER);
    await pending;
    expect(socket.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(socket.frames("hello")).toHaveLength(0);
    expect(socket.attachment).toBeNull();
  });

  it("a member connect says hello and persists an unbound tagged attachment", async () => {
    const sockets = new ChatSockets(new FakeHarness().asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    expect(socket.frames("hello")).toHaveLength(1);
    expect(socket.attachment).toEqual({ auth: MEMBER, protocol: SOCRATES_WS_PROTOCOL });
  });

  it("watch sends the view once and forwards only the active watch's ops", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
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
    await deliver(sockets, socket, { id: "b1", method: "btw", params: {} });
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

    await deliver(sockets, socket, { id: "s1", method: "submit", params: { input: "還能送嗎" } });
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
    const delivering = deliver(sockets, socket, {
      id: "s1",
      method: "submit",
      params: { input: "被登出後還送得出嗎" },
    });
    await Promise.resolve();
    expect(harness.visited).toEqual([]);
    await sockets.disconnectUser("u1");
    release();
    await delivering;
    expect(socket.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(harness.visited).toEqual([]);
    expect(socket.sent.some((frame) => frame.type === "response" && frame.ok && frame.id === "s1")).toBe(false);
  });

  it("notifyRunFailure skips detached sockets", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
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
    await deliver(sockets, socket, { id: "b1", method: "btw", params: { session: "42" } });
    expect(socket.frames("error")).toHaveLength(0);

    harness.listed.length = 0;
    await deliver(sockets, socket, { id: "s1", method: "submit", params: { input: "副視窗還活著嗎" } });
    const error = socket.frames("error").at(-1);
    expect(error).toMatchObject({ type: "response", id: "s1", ok: false, error: { code: "UnknownSession" } });
    expect(harness.visited.filter((id) => id === "42")).toHaveLength(1);
  });

  it("a superseded watch cannot clobber the newer watch's stream (#598)", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
    const first = harness.watches.get(ROOT_SESSION);
    expect(first).toBeDefined();
    await deliver(sockets, socket, { id: "w", method: "watch", params: { from: 2 } });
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
    const watching = deliver(sockets, socket, WATCH);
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
    const first = deliver(sockets, socket, { id: "w1", method: "watch", params: {} });
    const second = deliver(sockets, socket, { id: "w2", method: "watch", params: {} });
    await Promise.resolve();
    releaseSecond();
    releaseFirst();
    await Promise.all([first, second]);

    expect(created).toHaveLength(2);
    const [current, late] = created as [FakeWatch, FakeWatch];
    expect(late.stopCount).toBe(1);
    expect(current.stopCount).toBe(0);
    expect(socket.frames("view").at(-1)).toMatchObject({ type: "event", event: "view" });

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
    const stale = deliver(sockets, socket, { id: "w1", method: "watch", params: {} });
    expect(harness.visited).toEqual([ROOT_SESSION]);
    const rebind = deliver(sockets, socket, { id: "b1", method: "btw", params: { session: "42" } });
    await flush();
    expect(harness.visited).toEqual([ROOT_SESSION, "42"]);
    releaseFirst();
    await flush();
    expect(socket.frames("view")).toHaveLength(0);
    releaseSecond();
    await Promise.all([stale, rebind]);
    expect(socket.frames("view")).toHaveLength(1);
    expect(socket.frames("result").some((frame) => frame.type === "response" && frame.ok && frame.id === "b1")).toBe(
      true,
    );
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
    await deliver(sockets, socket, WATCH);
    const rootWatch = harness.watches.get(ROOT_SESSION);
    expect(rootWatch).toBeDefined();
    const rebind = deliver(sockets, socket, { id: "b1", method: "btw", params: { session: "42" } });
    await flush();
    expect(harness.watchRequests).toEqual([
      { session: ROOT_SESSION, window: {} },
      { session: "42", window: {} },
    ]);
    rootWatch?.end("failed");
    await flush();
    expect(harness.watchRequests).toHaveLength(2);
    expect(socket.frames("view")).toHaveLength(1);
    releaseSecond();
    await Promise.all([rebind]);
    expect(harness.watchRequests).toHaveLength(2);
    expect(harness.watches.get("42")?.stopped).toBe(false);
    expect(socket.frames("view")).toHaveLength(2);
    expect(socket.frames("result").some((frame) => frame.type === "response" && frame.ok && frame.id === "b1")).toBe(
      true,
    );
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
    await deliver(sockets, socket, WATCH);
    const rootWatch = harness.watches.get(ROOT_SESSION);
    expect(rootWatch).toBeDefined();
    const rebind = deliver(sockets, socket, { id: "b1", method: "btw", params: { session: "42" } });
    await flush();
    expect(harness.watchRequests).toEqual([
      { session: ROOT_SESSION, window: {} },
      { session: "42", window: {} },
    ]);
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

  it("disconnectAll shuts down every socket, tracked or hibernating, member or guest", async () => {
    const harness = new FakeHarness();
    const identities: SocketIdentity[] = [];
    const connections: Connection[] = [];
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, {
      authorize: async () => {
        const identity =
          identities.length === 0 ? MEMBER : identities.length === 1 ? { ...MEMBER, userId: "u2" } : GUEST;
        identities.push(identity);
        return identity;
      },
      connectionsOf: () => connections,
    });
    const first = await connect(sockets);
    const second = await connect(sockets);
    const guest = await connect(sockets);
    const hibernating = new FakeSocket({ auth: MEMBER, protocol: SOCRATES_WS_PROTOCOL });
    connections.push(second.asConnection(), guest.asConnection(), hibernating.asConnection());
    await deliver(sockets, first, WATCH);
    const watch = harness.watches.get(ROOT_SESSION);

    await sockets.disconnectAll();
    expect(first.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(second.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(guest.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(hibernating.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(hibernating.attachment).toBeNull();
    expect(watch?.stopped).toBe(true);

    await deliver(sockets, first, { id: "s1", method: "submit", params: { input: "還能送嗎" } });
    await deliver(sockets, second, { id: "s2", method: "submit", params: { input: "還能送嗎" } });
    expect(first.closes).toEqual([
      { code: 1008, reason: "unauthorized" },
      { code: 1008, reason: "unauthorized" },
    ]);
    expect(second.closes).toHaveLength(2);
    expect(guest.closes).toHaveLength(1);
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
    await deliver(sockets, mine, WATCH);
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
      auth: { kind: "member", userId: "u1", participantId: "p1", version: 3, expiresAt: LIVE_UNTIL, maySubmit: true },
      session: "42",
      protocol: SOCRATES_WS_PROTOCOL,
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
    const revoked = new FakeSocket({ auth: MEMBER, protocol: SOCRATES_WS_PROTOCOL });
    const anonymous = new FakeSocket(null);
    await sockets.reattach([revoked.asConnection(), anonymous.asConnection()], () => "revoked");
    expect(revoked.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(anonymous.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(harness.visited).toHaveLength(0);
  });

  it("reattach refuses a member whose session has expired, even when reverify passes", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const expired = new FakeSocket({
      auth: { kind: "member", userId: "u1", participantId: "p1", version: 3, expiresAt: 1, maySubmit: true },
      session: "42",
      protocol: SOCRATES_WS_PROTOCOL,
    });
    await sockets.reattach([expired.asConnection()], () => "member");
    expect(expired.closes).toEqual([{ code: 1008, reason: "unauthorized" }]);
    expect(harness.visited).toHaveLength(0);
  });

  it("an expired member identity cannot submit, fork, or conclude", async () => {
    const sockets = new ChatSockets(new FakeHarness().asHarness(), REGISTRY, {
      authorize: async () => ({ ...MEMBER, expiresAt: 1 }),
      openBtw: () => Promise.resolve("42"),
    });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { id: "s1", method: "submit", params: { input: "還能送嗎" } });
    expect(socket.errorOf("s1")).toMatchObject({ error: { code: "SubmitForbidden" } });
    await deliver(sockets, socket, { id: "b1", method: "btw", params: {} });
    expect(socket.errorOf("b1")).toMatchObject({ error: { code: "SubmitForbidden" } });
    await deliver(sockets, socket, { id: "c1", method: "conclude", params: {} });
    expect(socket.errorOf("c1")).toMatchObject({ error: { code: "SubmitForbidden" } });
  });

  it("notifyRunFailure reaches exactly the sockets bound to the session and dedupes per failure", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const root = await connect(sockets);
    const side = await connect(sockets);
    await deliver(sockets, side, { id: "b1", method: "btw", params: { session: "42" } });

    sockets.notifyRunFailure(ROOT_SESSION, "job-1");
    expect(root.frames("run_failed")).toHaveLength(1);
    expect(side.frames("run_failed")).toHaveLength(0);

    sockets.notifyRunFailure(ROOT_SESSION, "job-1");
    expect(root.frames("run_failed")).toHaveLength(1);
    sockets.notifyRunFailure(ROOT_SESSION, "job-2");
    expect(root.frames("run_failed")).toHaveLength(2);
  });

  it("a non-socrates.v2 upgrade is closed with the version-mismatch code and never says hello", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = new FakeSocket();
    await handlersOf(sockets).onConnect(socket.asConnection(), { request: new Request("https://chat.example/") });
    expect(socket.closes).toEqual([{ code: 4002, reason: "protocol_version_mismatch" }]);
    expect(socket.frames("hello")).toHaveLength(0);
    expect(socket.attachment).toBeNull();
    const unknownOnly = new FakeSocket();
    await handlersOf(sockets).onConnect(unknownOnly.asConnection(), {
      request: new Request("https://chat.example/", { headers: { "Sec-WebSocket-Protocol": "bearer, other.v1" } }),
    });
    expect(unknownOnly.closes).toEqual([{ code: 4002, reason: "protocol_version_mismatch" }]);
  });

  it("an attachment without the socrates.v2 protocol marker is closed with the version-mismatch code on reattach", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const stale = new FakeSocket({ auth: MEMBER });
    const current = new FakeSocket({ auth: MEMBER, protocol: SOCRATES_WS_PROTOCOL });
    await sockets.reattach([stale.asConnection(), current.asConnection()], () => "member");
    expect(stale.closes).toEqual([{ code: 4002, reason: "protocol_version_mismatch" }]);
    expect(harness.visited).toEqual([ROOT_SESSION]);
    expect(current.closes).toHaveLength(0);
  });

  it("unknown and malformed requests get structured protocol errors", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    const sendRaw = async (raw: string) => handlersOf(sockets).onMessage(socket.asConnection(), raw);

    await sendRaw(JSON.stringify({ id: "u1", method: "nope", params: {} }));
    expect(socket.errorOf("u1")).toMatchObject({ ok: false, error: { code: "unknown_method" } });

    await sendRaw(JSON.stringify({ id: "u2", method: "submit", params: { input: "   " } }));
    expect(socket.errorOf("u2")).toMatchObject({ ok: false, error: { code: "invalid_params" } });

    await sendRaw("not json at all");
    expect(socket.frames("protocol_error")).toHaveLength(1);

    await sendRaw(JSON.stringify({ type: "submit", input: "legacy frame without method envelope" }));
    expect(socket.frames("protocol_error")).toHaveLength(2);
  });

  it("submit responds with an operation receipt and the settled event reaches bound sockets", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
    await deliver(sockets, socket, { id: "s1", method: "submit", params: { input: "正義是什麼？" } });
    const receipt = socket.responseOf("s1");
    expect(receipt).toMatchObject({
      type: "response",
      ok: true,
      method: "submit",
      value: { operationId: "op", session: ROOT_SESSION },
    });
    sockets.notifySettled(ROOT_SESSION, "op", { status: "done", text: "回答" });
    sockets.notifySettled(ROOT_SESSION, "op", { status: "aborted" });
    const settled = socket.frames("settled");
    expect(settled).toHaveLength(2);
    expect(settled[0]).toMatchObject({
      type: "event",
      event: "settled",
      operationId: "op",
      session: ROOT_SESSION,
      outcome: { status: "done", text: "回答" },
    });
    const aborted = settled[1];
    if (aborted === undefined || aborted.type !== "event" || aborted.event !== "settled") {
      throw new Error("expected the settled event");
    }
    expect(aborted.outcome).toMatchObject({ status: "aborted" });
  });

  it("a submit on a bound-but-deleted btw session fails as UnknownSession before touching the run (#595)", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, {
      authorize: async () => MEMBER,
      submitRoute: () => {
        throw new Error("submit must not be routed");
      },
    });
    const socket = await connect(sockets);
    await deliver(sockets, socket, { id: "b1", method: "btw", params: { session: "42" } });
    expect(socket.responseOf("b1")).toBeDefined();

    harness.listed.length = 0;
    await deliver(sockets, socket, { id: "s1", method: "submit", params: { input: "還能送嗎" } });
    expect(socket.errorOf("s1")).toMatchObject({ type: "response", ok: false, error: { code: "UnknownSession" } });
    await deliver(sockets, socket, { id: "a1", method: "abort", params: {} });
    expect(socket.errorOf("a1")).toMatchObject({ error: { code: "UnknownSession" } });
    await deliver(sockets, socket, { id: "e1", method: "entries", params: { query: {}, limit: 10 } });
    expect(socket.errorOf("e1")).toMatchObject({ error: { code: "UnknownSession" } });
    await deliver(sockets, socket, { id: "b2", method: "btw", params: {} });
    expect(socket.errorOf("b2")).toMatchObject({ error: { code: "UnknownSession" } });
  });
});

describe("ChatSockets frame sequencing (#640)", () => {
  const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

  it("the install view restarts at seq 0 with the window's head cursor", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
    expect(socket.frames("view").at(-1)).toMatchObject({ type: "event", event: "view", seq: 0, cursor: 0 });

    await deliver(sockets, socket, { id: "w2", method: "watch", params: { from: 3 } });
    const rewatch = socket.frames("view").at(-1);
    expect(rewatch).toMatchObject({ type: "event", event: "view", seq: 0, cursor: 0 });
  });

  it("ops batches carry a contiguous per-generation from/to and the view's head cursor", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
    const watch = harness.watches.get(ROOT_SESSION);
    expect(watch).toBeDefined();

    watch?.emit({ entries: [{ id: 5 }], before: 0 }, ["op-1"]);
    watch?.emit({ entries: [{ id: 5 }, { id: 6 }], before: 0 }, ["op-2"]);
    watch?.emit({ entries: [{ id: 5 }, { id: 6 }, { id: 9 }], before: 0 }, ["op-3"]);
    const opsFrames = socket.frames("ops");
    expect(opsFrames).toHaveLength(3);
    expect(opsFrames[0]).toMatchObject({ from: 0, to: 1, cursor: 5, ops: ["op-1"] });
    expect(opsFrames[1]).toMatchObject({ from: 1, to: 2, cursor: 6, ops: ["op-2"] });
    expect(opsFrames[2]).toMatchObject({ from: 2, to: 3, cursor: 9, ops: ["op-3"] });
  });

  it("a rebind (btw) starts a fresh generation: the new view restarts seq at 0", async () => {
    const harness = new FakeHarness({ listed: [{ id: "42", parent: ROOT_SESSION, busy: false }] });
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
    harness.watches.get(ROOT_SESSION)?.emit({ entries: [{ id: 5 }], before: 0 }, ["root-op"]);
    await deliver(sockets, socket, { id: "b1", method: "btw", params: { session: "42" } });
    const views = socket.frames("view");
    expect(views).toHaveLength(2);
    expect(views[1]).toMatchObject({ event: "view", seq: 0, cursor: 0 });
    harness.watches.get("42")?.emit({ entries: [{ id: 1 }], before: 0 }, ["btw-op"]);
    expect(socket.frames("ops").at(-1)).toMatchObject({ from: 0, to: 1, cursor: 1, ops: ["btw-op"] });
  });

  it("an ended watch's resume starts a fresh view at seq 0", async () => {
    const harness = new FakeHarness();
    const sockets = new ChatSockets(harness.asHarness(), REGISTRY, { authorize: async () => MEMBER });
    const socket = await connect(sockets);
    await deliver(sockets, socket, WATCH);
    const watch = harness.watches.get(ROOT_SESSION);
    watch?.emit({ entries: [{ id: 7 }], before: 0 }, ["op-1"]);
    watch?.end("ended");
    await flush();
    const views = socket.frames("view");
    expect(views).toHaveLength(2);
    expect(views[1]).toMatchObject({ event: "view", seq: 0, cursor: 0 });
    expect(harness.watchRequests.at(-1)?.window).toEqual({ from: 8 });
    const resumed = harness.watches.get(ROOT_SESSION);
    resumed?.emit({ entries: [{ id: 7 }, { id: 8 }], before: 0 }, ["op-2"]);
    expect(socket.frames("ops").at(-1)).toMatchObject({ from: 0, to: 1, cursor: 8, ops: ["op-2"] });
  });
});
