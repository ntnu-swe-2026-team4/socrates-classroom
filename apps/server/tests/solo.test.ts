import { env } from "cloudflare:workers";
import { applyD1Migrations, runInDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai";
import { createApp } from "../src/app";
import { seedFixture } from "../src/seed";
import { parseServerMessage } from "@socrates/dialogue/ws/protocol";
import { SOCRATES_WS_PROTOCOL, type ServerMessage, type WsRequestFrame } from "@socrates/contract";
import { SoloThreadSchema } from "@socrates/contract";
import { all, batch } from "@socrates/lib/d1";
import { encryptKey } from "@socrates/gateway/secret-box";
import { registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { z } from "zod";
import { routeAgentRequest, frames, isEventOf, isHelloEvent, latestView, str } from "./helpers";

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
  return createApp()(new Request(url, init), env);
}

async function connectSolo(thread: string, cookie?: string, lang?: string, guidance?: string): Promise<WebSocket> {
  const search = new URLSearchParams();
  if (lang) search.set("lang", lang);
  if (guidance) search.set("guidance", guidance);
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/solo-chat/${thread}?${search}`, {
      headers: {
        Upgrade: "websocket",
        "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
        ...(cookie ? { Cookie: cookie } : {}),
      },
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
  it("leaves guidance unset for an existing solo dialogue after a member chooses a preference", async () => {
    const headers = { "Content-Type": "application/json", Cookie: userCookie };
    const created = await call("/api/solo/threads", { method: "POST", headers, body: "{}" });
    const { id } = SoloThreadSchema.parse(await created.json());
    const thread = `${userId}:${id}`;
    const socket = await connectSolo(thread, userCookie);
    try {
      const rx = frames(socket);
      await rx.until((list) => list.some(isHelloEvent));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      await rx.until((list) => list.some(isEventOf("view")));
      socket.send(
        JSON.stringify({ id: "s", method: "submit", params: { input: "公平是什麼？" } } satisfies WsRequestFrame),
      );
      await rx.until((list) => latestView(list)?.entries.some((entry) => entry.kind === "pi.assistant") === true);
    } finally {
      socket.close();
    }
    const saved = await call("/api/me/preferences", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ dialogueGuidance: "multiplist" }),
    });
    expect(saved.status).toBe(200);
    const again = await connectSolo(thread, userCookie);
    try {
      await waitMessage(again, isHelloEvent);
      const stub = env.SoloChat.getByName(thread);
      expect(
        await runInDurableObject(stub, (_instance, state) => state.storage.get("dialogueGuidance")),
      ).toBeUndefined();
    } finally {
      again.close();
    }
  });

  it("keeps the initial guidance in the solo thread across reconnects", async () => {
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "Guidance" }),
    });
    const { id } = SoloThreadSchema.parse(await created.json());
    const thread = `${userId}:${id}`;
    for (const guidance of ["multiplist", "evaluativist"]) {
      expect(
        (
          await call("/api/me/preferences", {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Cookie: userCookie },
            body: JSON.stringify({ dialogueGuidance: guidance }),
          })
        ).status,
      ).toBe(200);
      const socket = await connectSolo(thread, userCookie, "es", "absolutist");
      await waitMessage(socket, isHelloEvent);
      socket.close();
    }
    const stub = env.SoloChat.get(env.SoloChat.idFromName(thread));
    expect(await runInDurableObject(stub, (_instance, state) => state.storage.get("dialogueGuidance"))).toBe(
      "multiplist",
    );
  });

  it("refuses to open a thread that has no record owned by the signed-in user", async () => {
    const socket = await connectSolo(`${userId}:solo_missing`, userCookie);
    try {
      const firstEvent = await new Promise<string | number>((resolve) => {
        socket.addEventListener("message", (event) => {
          if (typeof event.data === "string" && isHelloEvent(parseServerMessage(event.data))) resolve("hello");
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
      await waitMessage(socket, isHelloEvent);
      const removed = await call(`/api/solo/threads/${id}`, { method: "DELETE", headers: { Cookie: userCookie } });
      expect(removed.status).toBe(204);
      const firstEvent = new Promise<string | number>((resolve) => {
        socket.addEventListener("message", () => resolve("message"), { once: true });
        socket.addEventListener("close", (event) => resolve(event.code), { once: true });
      });
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      expect(await firstEvent).toBe(1008);
    } finally {
      socket.close();
    }
  });

  it("rejects unauthorized connection with 1008", async () => {
    const thread = `${userId}:solo_test1`;
    const res = await routeAgentRequest(
      new Request(`https://example.com/agents/solo-chat/${thread}`, {
        headers: { Upgrade: "websocket", "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL },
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
        headers: {
          Upgrade: "websocket",
          "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL,
          Cookie: userCookie,
        },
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

  it.each(["ja", "ja-JP"])("remembers Japanese for ?lang=%s across invalid reconnects", async (locale) => {
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({}),
    });
    expect(created.status).toBe(201);
    const { id } = SoloThreadSchema.parse(await created.json());
    const thread = `${userId}:${id}`;
    const stub = env.SoloChat.get(env.SoloChat.idFromName(thread));

    for (const lang of [locale, "it", "english", undefined]) {
      const socket = await connectSolo(thread, userCookie, lang);
      try {
        await waitMessage(socket, isHelloEvent);
        const saved = await runInDurableObject(stub, (_instance, state) => state.storage.get<string>("studentLang"));
        expect(saved, `lang=${lang}`).toBe("ja");
      } finally {
        socket.close();
      }
    }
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

    await waitMessage(socket, isHelloEvent);

    socket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
    await waitMessage(socket, isEventOf("view"));

    socket.send(
      JSON.stringify({
        id: "req-1",
        method: "submit",
        params: { input: "我認為人有完全的自由意志。" },
      } satisfies WsRequestFrame),
    );

    await waitMessage(
      socket,
      (msg): msg is Extract<ServerMessage, { type: "response"; ok: true }> =>
        msg.type === "response" && msg.ok && msg.id === "req-1",
    );

    const ops = await waitMessage(socket, isEventOf("ops"));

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
      await rx.until((messages) => messages.some(isHelloEvent));
      socket.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      await rx.until((messages) => messages.some(isEventOf("view")));
      socket.send(
        JSON.stringify({
          id: "gateway",
          method: "submit",
          params: { input: "What is justice?" },
        } satisfies WsRequestFrame),
      );
      const assistant = (messages: ServerMessage[]) =>
        latestView(messages)
          ?.entries.flatMap((entry) => entry.model ?? [])
          .find((message) => message.role === "assistant");
      await rx.until((messages) => assistant(messages) !== undefined);
      expect(assistant(rx.list)).toMatchObject({ provider, model: "owner-model" });
      const installed = await runInDurableObject(stub, (instance) =>
        instance.core.registry
          .snapshot()
          .installed()
          .map((extension) => ({ name: extension.name, tools: extension.tools?.map((tool) => tool.name) ?? [] })),
      );
      const modes = installed.find((extension) => extension.name === "socrates-mode");
      expect(modes).toEqual({ name: "socrates-mode", tools: ["set_mode"] });
      await expect
        .poll(() =>
          all(env.DB, "SELECT user_id, model FROM teacher_key_usage WHERE provider_id = $provider", { provider }),
        )
        .toEqual([{ user_id: ownerId, model: "owner-model" }]);
    } finally {
      socket.close();
    }
  });

  it("a transient verification failure at upgrade closes with 1011 (not 1008) and reconnect recovers", async () => {
    const created = await call("/api/solo/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: userCookie },
      body: JSON.stringify({ title: "暫時性錯誤" }),
    });
    expect(created.status).toBe(201);
    const { id } = SoloThreadSchema.parse(await created.json());
    const thread = `${userId}:${id}`;

    const originalDb = env.DB;
    let socket: WebSocket | undefined;
    try {
      Object.defineProperty(env, "DB", {
        value: {
          prepare: () => {
            throw new Error("simulated transient D1 outage");
          },
        },
      });
      const failing = await connectSolo(thread, userCookie);
      socket = failing;
      const closeCode = new Promise<number | null>((resolve) => {
        const bail = setTimeout(() => resolve(null), 8_000);
        failing.addEventListener(
          "close",
          (event) => {
            clearTimeout(bail);
            resolve(event.code);
          },
          { once: true },
        );
      });
      expect(await closeCode).toBe(1011);
    } finally {
      Object.defineProperty(env, "DB", { value: originalDb });
      socket?.close();
    }

    const recovered = await connectSolo(thread, userCookie);
    try {
      const rx = frames(recovered);
      await rx.until((messages) => messages.some(isHelloEvent));
      recovered.send(JSON.stringify({ id: "w", method: "watch", params: {} } satisfies WsRequestFrame));
      await rx.until((messages) => messages.some(isEventOf("view")));
      recovered.send(
        JSON.stringify({
          id: "recovered",
          method: "submit",
          params: { input: "重新連上了。" },
        } satisfies WsRequestFrame),
      );
      await rx.until((messages) =>
        messages.some((message) => message.type === "response" && message.ok && message.id === "recovered"),
      );
    } finally {
      recovered.close();
    }
  }, 20_000);
});
