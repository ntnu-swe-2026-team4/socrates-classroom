import { env } from "cloudflare:workers";
import { applyD1Migrations, runInDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it, vi } from "vitest";
import { z } from "zod";
import { createApp } from "../src/app";
import { seedFixture } from "../src/seed";
import { BackgroundTaskSchema, SoloReportStateSchema, SoloThreadSchema } from "@socrates/contract";
import { agentUpgrade, frames, latestView, upgradedWebSocket } from "./helpers";

const migrations = inject("d1Migrations");

let cookie: string;
let otherCookie: string;
let userId: string;

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  return createApp()(new Request(`https://example.com${path}`, init), env);
}

async function login(email: string): Promise<{ cookie: string; id: string }> {
  const response = await call("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "demo-demo" }),
  });
  expect(response.status).toBe(200);
  const body = z.object({ id: z.string() }).parse(await response.json());
  return { cookie: response.headers.get("Set-Cookie")?.split(";")[0] ?? "", id: body.id };
}

async function newThread(): Promise<string> {
  const response = await call("/api/solo/threads", {
    method: "POST",
    headers: { "content-type": "application/json", Cookie: cookie },
    body: JSON.stringify({ title: "朋友作弊該不該講" }),
  });
  return SoloThreadSchema.parse(await response.json()).id;
}

async function markConcluded(threadId: string): Promise<void> {
  await runInDurableObject(env.SoloChat.getByName(`${userId}:${threadId}`), async (_instance, state) => {
    state.storage.kv.put("dialogue-conclusion", { kind: "concluded", at: 1 });
  });
}

async function discussAndEnd(threadId: string, said: string): Promise<void> {
  const socket = await upgradedWebSocket(
    await agentUpgrade(`/agents/solo-chat/${userId}:${threadId}`, cookie),
    "solo chat websocket",
  );
  const rx = frames(socket);
  await rx.until((list) => list.some((message) => message.type === "event" && message.event === "hello"));
  socket.send(JSON.stringify({ id: "w1", method: "watch", params: {} }));
  await rx.until((list) => list.some((message) => message.type === "event" && message.event === "view"));
  socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: said } }));
  await rx.until((list) => {
    const entries = latestView(list)?.entries ?? [];
    const proposed = entries.findIndex((entry) => entry.kind === "app.conclusion_proposed");
    return proposed !== -1 && entries.slice(proposed + 1).some((entry) => entry.kind === "pi.assistant");
  });
  socket.send(JSON.stringify({ id: "c1", method: "conclude", params: {} }));
  await rx.until((list) => list.some((message) => message.type === "response" && message.id === "c1"));
  socket.close();
}

async function reportState(threadId: string, as = cookie) {
  const response = await call(`/api/solo/threads/${threadId}/report`, { headers: { Cookie: as } });
  expect(response.status).toBe(200);
  return SoloReportStateSchema.parse(await response.json());
}

function createReport(threadId: string, as = cookie): Promise<Response> {
  return call(`/api/solo/threads/${threadId}/report`, { method: "POST", headers: { Cookie: as } });
}

async function soloTask(threadId: string, as = cookie) {
  const response = await call("/api/background-tasks", { headers: { Cookie: as } });
  const tasks = z.array(BackgroundTaskSchema).parse(await response.json());
  return tasks.find((task) => task.kind === "solo_report" && task.id === threadId);
}

function retryTask(threadId: string, as = cookie): Promise<Response> {
  return call("/api/background-tasks/retry", {
    method: "POST",
    headers: { "content-type": "application/json", Cookie: as },
    body: JSON.stringify({ kind: "solo_report", id: threadId }),
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const first = await login("student-a@socrates.tw");
  cookie = first.cookie;
  userId = first.id;
  otherCookie = (await login("student-b@socrates.tw")).cookie;
});

describe("solo report API (#1021)", () => {
  it("has no report before the discussion ends and refuses to make one", async () => {
    const threadId = await newThread();
    expect(await reportState(threadId)).toEqual({ status: "none" });
    expect((await createReport(threadId)).status).toBe(409);
    expect(await reportState(threadId)).toEqual({ status: "none" });
  });

  it("hides another user's thread", async () => {
    const threadId = await newThread();
    await markConcluded(threadId);
    expect((await createReport(threadId, otherCookie)).status).toBe(404);
    const read = await call(`/api/solo/threads/${threadId}/report`, { headers: { Cookie: otherCookie } });
    expect(read.status).toBe(404);
  });

  it("rejects callers who are not signed in", async () => {
    const threadId = await newThread();
    expect((await call(`/api/solo/threads/${threadId}/report`)).status).toBe(401);
  });

  it("generates the report of an ended discussion through the workflow", async () => {
    const threadId = await newThread();
    await markConcluded(threadId);
    const started = await createReport(threadId);
    expect(started.status).toBe(200);
    const first = SoloReportStateSchema.parse(await started.json());
    if (first.status === "pending" || first.status === "generating") expect(first.turns).toBe(0);
    const state = await vi.waitFor(
      async () => {
        const current = await reportState(threadId);
        expect(current.status).toBe("ready");
        return current;
      },
      { timeout: 15000, interval: 100 },
    );
    expect(state).toEqual({ status: "ready", content: { sufficient: false }, excerpts: [] });
  });

  it("reviews what the person actually said and returns those lines", async () => {
    const threadId = await newThread();
    const said = "朋友之間要守約，我說完了";
    await discussAndEnd(threadId, said);
    expect((await createReport(threadId)).status).toBe(200);
    const state = await vi.waitFor(
      async () => {
        const current = await reportState(threadId);
        expect(current.status).toBe("ready");
        return current;
      },
      { timeout: 15000, interval: 100 },
    );
    expect(state).toMatchObject({
      content: { sufficient: true },
      excerpts: [{ turn: 1, assistant: null, student: said }],
    });
  });

  it("lists the report as the owner's background task and retries a timed out one", async () => {
    const threadId = await newThread();
    await markConcluded(threadId);
    await createReport(threadId);
    await vi.waitFor(async () => expect((await soloTask(threadId))?.status).toBe("ready"), {
      timeout: 15000,
      interval: 100,
    });
    expect(await soloTask(threadId)).toMatchObject({ threadId, title: "朋友作弊該不該講", progress: 100 });
    expect(await soloTask(threadId, otherCookie)).toBeUndefined();
    expect((await retryTask(threadId)).status).toBe(409);

    await env.DB.prepare("UPDATE solo_reports SET status = 'generating', content = NULL WHERE thread_id = ?1")
      .bind(threadId)
      .run();
    expect(await soloTask(threadId)).toMatchObject({ status: "running", progress: 10 });
    await env.DB.prepare("UPDATE solo_reports SET content = '{}' WHERE thread_id = ?1").bind(threadId).run();
    expect(await soloTask(threadId)).toMatchObject({ status: "running", progress: 50 });

    await env.DB.prepare("UPDATE solo_reports SET status = 'generating', updated_at = ?2 WHERE thread_id = ?1")
      .bind(threadId, "2000-01-01T00:00:00.000Z")
      .run();
    expect(await soloTask(threadId)).toMatchObject({ status: "failed", error: { code: "generation_timeout" } });
    expect((await retryTask(threadId, otherCookie)).status).toBe(404);
    expect((await retryTask(threadId)).status).toBe(200);
    await vi.waitFor(async () => expect((await soloTask(threadId))?.status).toBe("ready"), {
      timeout: 15000,
      interval: 100,
    });
  });
});
