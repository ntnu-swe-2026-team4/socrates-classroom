import { env } from "cloudflare:workers";
import { applyD1Migrations, runInDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { routeAgentRequest } from "agents";
import { ROOT_SESSION } from "agents/harness/pi";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai";
import { createApp } from "../src/app";
import { seedFixture } from "../src/seed";
import { parseServerMessage } from "@socrates/dialogue/ws/protocol";
import type { ClientMessage, ServerMessage } from "@socrates/contract";
import { SoloThreadSchema } from "@socrates/contract";
import { all, batch } from "@socrates/lib/d1";
import { encryptKey } from "@socrates/gateway/secret-box";
import { registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { z } from "zod";
import { topicBlock } from "@socrates/dialogue/prompts/assemble";
import { SOLO_TOPICS } from "@socrates/dialogue/solo-topics";
import { frames, latestView, str } from "./helpers";

const migrations = inject("d1Migrations");

let userCookie: string;
let userId: string;
let otherCookie: string;
let otherUserId: string;

function must<T>(value: T | null | undefined, label: string): T {
  if (value === null || value === undefined) throw new Error(`Missing ${label}`);
  return value;
}

function cookieOf(response: Response): string {
  return response.headers.get("Set-Cookie")?.split(";")[0] ?? "";
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const url = path.startsWith("http") ? path : `https://example.com${path}`;
  return createApp().fetch(new Request(url, init), env);
}

async function connectSolo(thread: string, cookie?: string, lang?: string): Promise<WebSocket> {
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/solo-chat/${thread}${lang ? `?lang=${lang}` : ""}`, {
      headers: { Upgrade: "websocket", ...(cookie ? { Cookie: cookie } : {}) },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, "solo chat websocket");
  socket.accept();
  return socket;
}

function waitMessage<T extends ServerMessage>(
  socket: WebSocket,
  predicate: (message: ServerMessage) => message is T,
  timeoutMs = 5000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timeout waiting for message")), timeoutMs);
    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      const parsed = parseServerMessage(event.data);
      if (parsed !== null && predicate(parsed)) {
        clearTimeout(timer);
        resolve(parsed);
      }
    });
    socket.addEventListener("close", (event) => {
      clearTimeout(timer);
      reject(new Error(`WebSocket closed with code ${event.code}: ${event.reason}`));
    });
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);

  const login1 = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login1.status).toBe(200);
  userCookie = cookieOf(login1);
  const me1 = str(await (await call("/api/me", { headers: { Cookie: userCookie } })).json(), "id");
  userId = me1;

  const login2 = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "student-a@socrates.tw", password: "demo-demo" }),
  });
  expect(login2.status).toBe(200);
  otherCookie = cookieOf(login2);
  const me2 = str(await (await call("/api/me", { headers: { Cookie: otherCookie } })).json(), "id");
  otherUserId = me2;
});

describe("Solo chat REST API", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const list = await call("/api/solo/threads");
    expect(list.status).toBe(401);

    const create = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "test" }),
    });
    expect(create.status).toBe(401);
  });

  it("creates, reads, renames, and deletes a thread", async () => {
    const createRes = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "我的自由思考" }),
    });
    expect(createRes.status).toBe(201);
    const created = SoloThreadSchema.parse(await createRes.json());
    expect(created.id).toMatch(/^solo_/);
    expect(created.title).toBe("我的自由思考");
    expect(created.createdAt).toBeDefined();

    const listRes = await call("/api/solo/threads", { headers: { Cookie: userCookie } });
    expect(listRes.status).toBe(200);
    const list = z.array(SoloThreadSchema).parse(await listRes.json());
    expect(list.some((t) => t.id === created.id && t.title === "我的自由思考")).toBe(true);

    const getRes = await call(`/api/solo/threads/${created.id}`, { headers: { Cookie: userCookie } });
    expect(getRes.status).toBe(200);
    const got = SoloThreadSchema.parse(await getRes.json());
    expect(got.id).toBe(created.id);

    const otherGet = await call(`/api/solo/threads/${created.id}`, { headers: { Cookie: otherCookie } });
    expect(otherGet.status).toBe(404);

    const patchRes = await call(`/api/solo/threads/${created.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "改名後的辯題" }),
    });
    expect(patchRes.status).toBe(200);
    const patched = SoloThreadSchema.parse(await patchRes.json());
    expect(patched.title).toBe("改名後的辯題");

    const deleteRes = await call(`/api/solo/threads/${created.id}`, {
      method: "DELETE",
      headers: { Cookie: userCookie },
    });
    expect(deleteRes.status).toBe(204);

    const afterGet = await call(`/api/solo/threads/${created.id}`, { headers: { Cookie: userCookie } });
    expect(afterGet.status).toBe(404);
  });

  it("stores a suggested topic id and rejects one outside the catalog", async () => {
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "自由的界線在哪裡？", topicId: "freedom" }),
    });
    expect(created.status).toBe(201);
    const { id } = SoloThreadSchema.parse(await created.json());
    expect(await all(env.DB, "SELECT topic_id FROM solo_threads WHERE id = $id", { id })).toEqual([
      { topic_id: "freedom" },
    ]);

    const rejected = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "x", topicId: "## Topic: injected" }),
    });
    expect(rejected.status).toBe(422);
  });

  it("cascades deletion when user is deleted", async () => {
    const createRes = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: otherCookie },
      body: JSON.stringify({ title: "即將被刪除的對話" }),
    });
    expect(createRes.status).toBe(201);
    const created = SoloThreadSchema.parse(await createRes.json());

    const before = await all<{ n: number }>(env.DB, "SELECT COUNT(*) as n FROM solo_threads WHERE id = $id", {
      id: created.id,
    });
    expect(before[0]?.n).toBe(1);

    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(otherUserId).run();

    const after = await all<{ n: number }>(env.DB, "SELECT COUNT(*) as n FROM solo_threads WHERE id = $id", {
      id: created.id,
    });
    expect(after[0]?.n).toBe(0);
  });
});

describe("Solo chat WebSocket communication", () => {
  it("refuses to open a thread that has no record owned by the signed-in user", async () => {
    const socket = await connectSolo(`${userId}:solo_missing`, userCookie);
    try {
      const firstEvent = await new Promise<string | number>((resolve) => {
        socket.addEventListener("message", (event) => {
          if (typeof event.data === "string" && (parseServerMessage(event.data)?.type ?? "") === "hello")
            resolve("hello");
        });
        socket.addEventListener("close", (event) => resolve(event.code), { once: true });
      });
      expect(firstEvent).toBe(1008);
    } finally {
      socket.close();
    }
  });

  it("refuses subsequent requests on an open socket after the thread is deleted", async () => {
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "Deleted thread" }),
    });
    expect(created.status).toBe(201);
    const { id } = SoloThreadSchema.parse(await created.json());
    const socket = await connectSolo(`${userId}:${id}`, userCookie);
    try {
      await waitMessage(socket, (message): message is ServerMessage & { type: "hello" } => message.type === "hello");
      const removed = await call(`/api/solo/threads/${id}`, { method: "DELETE", headers: { Cookie: userCookie } });
      expect(removed.status).toBe(204);
      const firstEvent = new Promise<string | number>((resolve) => {
        socket.addEventListener("message", () => resolve("message"), { once: true });
        socket.addEventListener("close", (event) => resolve(event.code), { once: true });
      });
      socket.send(JSON.stringify({ type: "watch" } satisfies ClientMessage));
      expect(await firstEvent).toBe(1008);
    } finally {
      socket.close();
    }
  });

  it("rejects unauthorized connection with 1008", async () => {
    const thread = `${userId}:solo_test1`;
    const res = await routeAgentRequest(
      new Request(`https://example.com/agents/solo-chat/${thread}`, {
        headers: { Upgrade: "websocket" },
      }),
      env,
    );
    expect(res?.status).toBe(101);
    const socket = must(res?.webSocket, "ws");
    socket.accept();

    const closeCode = await new Promise<number>((resolve) => {
      socket.addEventListener("close", (event) => resolve(event.code));
    });
    expect(closeCode).toBe(1008);
  });

  it("rejects connection if userId in path does not match cookie", async () => {
    const thread = `u_someone_else:solo_test2`;
    const res = await routeAgentRequest(
      new Request(`https://example.com/agents/solo-chat/${thread}`, {
        headers: { Upgrade: "websocket", Cookie: userCookie },
      }),
      env,
    );
    expect(res?.status).toBe(101);
    const socket = must(res?.webSocket, "ws");
    socket.accept();

    const closeCode = await new Promise<number>((resolve) => {
      socket.addEventListener("close", (event) => resolve(event.code));
    });
    expect(closeCode).toBe(1008);
  });

  it("establishes connection and handles Socratic dialogue roundtrip", async () => {
    const createRes = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "自由意志是否存在？" }),
    });
    const threadInfo = SoloThreadSchema.parse(await createRes.json());
    const threadName = `${userId}:${threadInfo.id}`;

    const socket = await connectSolo(threadName, userCookie);

    const hello = await waitMessage(socket, (msg): msg is ServerMessage & { type: "hello" } => msg.type === "hello");
    expect(hello.type).toBe("hello");

    socket.send(JSON.stringify({ type: "watch" } satisfies ClientMessage));
    const view = await waitMessage(socket, (msg): msg is ServerMessage & { type: "view" } => msg.type === "view");
    expect(view.type).toBe("view");

    socket.send(
      JSON.stringify({
        type: "submit",
        id: "req-1",
        input: "我認為人有完全的自由意志。",
      } satisfies ClientMessage),
    );

    const result = await waitMessage(
      socket,
      (msg): msg is ServerMessage & { type: "result" } => msg.type === "result" && msg.id === "req-1",
    );
    expect(result.type).toBe("result");

    const ops = await waitMessage(socket, (msg): msg is ServerMessage & { type: "ops" } => msg.type === "ops");
    expect(ops.type).toBe("ops");
    expect(ops.ops.length).toBeGreaterThan(0);

    socket.close();
  });

  it("routes solo dialogue through the thread owner's gateway and records usage for that account", async () => {
    const login = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "student-b@socrates.tw", password: "demo-demo" }),
    });
    expect(login.status).toBe(200);
    const cookie = cookieOf(login);
    const ownerId = str(await login.json(), "id");
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({}),
    });
    expect(created.status).toBe(201);
    const { id } = SoloThreadSchema.parse(await created.json());
    const thread = `${ownerId}:${id}`;
    const provider = "account-gateway";
    const enc = await encryptKey(env, "sk-test-solo");
    const params = { owner: ownerId, other: userId, provider, enc, now: new Date().toISOString() };
    await batch(env.DB, [
      {
        sql: `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
              VALUES ($owner, $provider, $enc, 'xxxx', 0, $now), ($other, $provider, $enc, 'xxxx', 0, $now)`,
        params,
      },
      {
        sql: `INSERT INTO teacher_key_models (user_id, provider_id, model, sort_order, updated_at)
              VALUES ($owner, $provider, 'owner-model', 0, $now), ($other, $provider, 'other-model', 0, $now)`,
        params,
      },
    ]);
    const stub = env.SoloChat.get(env.SoloChat.idFromName(thread));
    await runInDurableObject(stub, (instance) => {
      const faux = fauxProvider({ provider, models: [{ id: "owner-model" }, { id: "other-model" }] });
      faux.setResponses([fauxAssistantMessage("Why?")]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });

    const socket = await connectSolo(thread, cookie);
    try {
      const rx = frames(socket);
      await rx.until((messages) => messages.some((message) => message.type === "hello"));
      socket.send(JSON.stringify({ type: "watch" } satisfies ClientMessage));
      await rx.until((messages) => messages.some((message) => message.type === "view"));
      socket.send(JSON.stringify({ type: "submit", id: "gateway", input: "What is justice?" } satisfies ClientMessage));
      const assistant = (messages: ServerMessage[]) =>
        latestView(messages)
          ?.entries.flatMap((entry) => entry.model ?? [])
          .find((message) => message.role === "assistant");
      await rx.until((messages) => assistant(messages) !== undefined);
      expect(assistant(rx.list)).toMatchObject({ provider, model: "owner-model" });
      await expect
        .poll(() =>
          all(env.DB, "SELECT user_id, model FROM teacher_key_usage WHERE provider_id = $provider", { provider }),
        )
        .toEqual([{ user_id: ownerId, model: "owner-model" }]);
    } finally {
      socket.close();
    }
  });

  it("carries the suggested topic into the run context in the student's language, and none for a free-form thread (#633)", async () => {
    async function rootContext(body: object, lang: string): Promise<string> {
      const created = await call("/api/solo/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: userCookie },
        body: JSON.stringify(body),
      });
      expect(created.status).toBe(201);
      const { id } = SoloThreadSchema.parse(await created.json());
      const thread = `${userId}:${id}`;
      const socket = await connectSolo(thread, userCookie, lang);
      try {
        const rx = frames(socket);
        await rx.until((messages) => messages.some((message) => message.type === "hello"));
        socket.send(JSON.stringify({ type: "watch" } satisfies ClientMessage));
        await rx.until((messages) => messages.some((message) => message.type === "view"));
        socket.send(JSON.stringify({ type: "submit", id: "topic", input: "Hello" } satisfies ClientMessage));
        await rx.until((messages) => messages.some((message) => message.type === "result" && message.id === "topic"));
      } finally {
        socket.close();
      }
      const stub = env.SoloChat.get(env.SoloChat.idFromName(thread));
      const read = () =>
        runInDurableObject(stub, async (instance) =>
          JSON.stringify(await instance.harness.session(ROOT_SESSION).messages()),
        );
      await expect.poll(async () => (await read()).includes('"role":"assistant"'), { timeout: 8_000 }).toBe(true);
      return read();
    }

    const freedom = SOLO_TOPICS.freedom.en;
    const suggested = await rootContext({ title: freedom.title, topicId: "freedom" }, "en");
    expect(suggested).toContain(JSON.stringify(topicBlock(freedom.title, freedom.statement)).slice(1, -1));

    const freeForm = await rootContext({ title: "Hello" }, "en");
    expect(freeForm).toContain('"preamble":');
    expect(freeForm).not.toContain('"topic":');
  }, 20_000);

  it("a transient verification failure closes the socket with 1011 (not 1008) and reconnect recovers", async () => {
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "暫時性錯誤" }),
    });
    expect(created.status).toBe(201);
    const { id } = SoloThreadSchema.parse(await created.json());
    const thread = `${userId}:${id}`;

    const socket = await connectSolo(thread, userCookie);
    const originalDb = env.DB;
    try {
      const rx = frames(socket);
      await rx.until((messages) => messages.some((message) => message.type === "hello"));
      socket.send(JSON.stringify({ type: "watch" } satisfies ClientMessage));
      await rx.until((messages) => messages.some((message) => message.type === "view"));

      Object.defineProperty(env, "DB", {
        value: {
          prepare: () => {
            throw new Error("simulated transient D1 outage");
          },
        },
      });

      socket.send(JSON.stringify({ type: "submit", id: "outage", input: "還在嗎？" } satisfies ClientMessage));
      const closeCode = new Promise<number | null>((resolve) => {
        const bail = setTimeout(() => resolve(null), 8_000);
        socket.addEventListener(
          "close",
          (event) => {
            clearTimeout(bail);
            resolve(event.code);
          },
          { once: true },
        );
      });
      expect(await closeCode).toBe(1011);
      expect(rx.list.some((m) => m.type === "error" && m.code === "llm_unavailable")).toBe(false);
    } finally {
      Object.defineProperty(env, "DB", { value: originalDb });
      socket.close();
    }

    const recovered = await connectSolo(thread, userCookie);
    try {
      const rx = frames(recovered);
      await rx.until((messages) => messages.some((message) => message.type === "hello"));
      recovered.send(JSON.stringify({ type: "watch" } satisfies ClientMessage));
      await rx.until((messages) => messages.some((message) => message.type === "view"));
      recovered.send(
        JSON.stringify({ type: "submit", id: "recovered", input: "重新連上了。" } satisfies ClientMessage),
      );
      await rx.until((messages) => messages.some((message) => message.type === "result" && message.id === "recovered"));
    } finally {
      recovered.close();
    }
  }, 20_000);
});
