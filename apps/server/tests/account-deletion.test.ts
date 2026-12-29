import { env } from "cloudflare:workers";
import { applyD1Migrations, runInDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai";
import { ActivitySlotsSchema, ReportStatusResponseSchema, SoloThreadSchema } from "@socrates/contract";
import { encryptKey } from "@socrates/gateway/secret-box";
import { registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { batch, one } from "@socrates/lib/d1";
import { z } from "zod";
import {
  agentUpgrade,
  call,
  classroomWithActivity,
  closeCodeOf,
  cookieOf,
  frames,
  registerStudent,
  speak,
  str,
  upgradedWebSocket,
  verifyUserEmail,
} from "./helpers";

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };
const SOLO_PROVIDER = "account-deletion-solo";
const ACCOUNT_PASSWORD = "Qx7vTm2Rkn!Wd9ze";
const STUDENT_PASSWORD = "Pw7qx9Kz2Vt!mQe";

async function signup(name: string): Promise<{ id: string; email: string; session: string }> {
  const email = `${crypto.randomUUID()}@socrates.tw`;
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password: ACCOUNT_PASSWORD, name, tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const id = str(await res.json(), "id");
  await verifyUserEmail(id);
  return { id, email, session: cookieOf(res) };
}

async function reauthed(session: string, password = ACCOUNT_PASSWORD): Promise<string> {
  const res = await call("/api/auth/reauth/password", {
    method: "POST",
    headers: { ...json, Cookie: session },
    body: JSON.stringify({ password }),
  });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

function deleteAccount(session: string, reauthCookie: string): Promise<Response> {
  return call("/api/me", { method: "DELETE", headers: { Cookie: `${session}; ${reauthCookie}` } });
}

async function uploadAvatar(session: string): Promise<void> {
  const res = await call("/api/me/avatar", {
    method: "POST",
    headers: { "Content-Type": "image/jpeg", Cookie: session },
    body: new Uint8Array([0xff, 0xd8, 0xff, 0x11, 0x22, 0x33, 0xff, 0xd9]),
  });
  expect(res.status).toBe(200);
}

async function avatarObjectCount(userId: string): Promise<number> {
  return (await env.AVATARS.list({ prefix: `avatars/${userId}/` })).objects.length;
}

async function durableObjectEmpty(namespace: DurableObjectNamespace, name: string): Promise<boolean> {
  return runInDurableObject(namespace.getByName(name), async (_instance, state) => {
    const kv = await state.storage.list();
    const tables = state.storage.sql
      .exec<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'",
      )
      .toArray();
    let rows = 0;
    for (const table of tables) {
      rows += state.storage.sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM "${table.name}"`).toArray()[0]?.n ?? 0;
    }
    const alarm = await state.storage.getAlarm();
    return kv.size === 0 && rows === 0 && alarm === null;
  });
}

async function registerCredentials(userId: string, provider: string, model: string): Promise<void> {
  const enc = await encryptKey(env, "sk-test-solo");
  const now = new Date().toISOString();
  await batch(env.DB, [
    {
      sql: `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
            VALUES ($id, $provider, $enc, 'xxxx', 0, $now)`,
      params: { id: userId, provider, enc, now },
    },
    {
      sql: `INSERT INTO teacher_key_models (user_id, provider_id, model, sort_order, updated_at)
            VALUES ($id, $provider, $model, 0, $now)`,
      params: { id: userId, provider, model, now },
    },
  ]);
}

async function registerSoloCredentials(userId: string): Promise<void> {
  await registerCredentials(userId, SOLO_PROVIDER, "solo-model");
}

const SLOW_REPLY = "這是一個刻意拉長的回答，用來確保執行仍在進行中。".repeat(40);

async function submitSlowTurn(path: string, session: string): Promise<void> {
  const res = await agentUpgrade(path, session);
  const socket = await upgradedWebSocket(res, "slow dialogue websocket");
  const rx = frames(socket);
  await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
  socket.send(JSON.stringify({ id: "w1", method: "watch", params: {} }));
  await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
  socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "什麼是正義？" } }));
  await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "s1"));
  socket.close();
}

async function soloSpeak(session: string, userId: string, threadId: string): Promise<void> {
  const stub = env.SoloChat.getByName(`${userId}:${threadId}`);
  await runInDurableObject(stub, (instance) => {
    const faux = fauxProvider({ provider: SOLO_PROVIDER, models: [{ id: "solo-model" }] });
    faux.setResponses([fauxAssistantMessage("正義需要被追問。")]);
    registerTestProvider(instance.core.endpoint, faux.provider);
  });

  const res = await agentUpgrade(`/agents/solo-chat/${userId}:${threadId}`, session);
  const socket = await upgradedWebSocket(res, "solo websocket");
  const rx = frames(socket);
  await rx.until((f) => f.some((m) => m.type === "event" && m.event === "hello"));
  socket.send(JSON.stringify({ id: "w1", method: "watch", params: {} }));
  await rx.until((f) => f.some((m) => m.type === "event" && m.event === "view"));
  socket.send(JSON.stringify({ id: "s1", method: "submit", params: { input: "什麼是正義？" } }));
  await rx.until((f) => f.some((m) => m.type === "response" && m.ok && m.id === "s1"));
  socket.close();
}

async function createSoloThread(session: string, title: string): Promise<string> {
  const res = await call("/api/solo/threads", {
    method: "POST",
    headers: { ...json, Cookie: session },
    body: JSON.stringify({ title }),
  });
  expect(res.status).toBe(201);
  return str(await res.json(), "id");
}

async function waitForProjection(activityId: string): Promise<void> {
  await expect
    .poll(
      async () =>
        (
          await one<{ n: number }>(env.DB, "SELECT COUNT(*) AS n FROM chat_turn_events WHERE activity_id = $aid", {
            aid: activityId,
          })
        )?.n ?? 0,
      { timeout: 20_000, interval: 500 },
    )
    .toBeGreaterThan(0);
}

async function waitForReportSettled(session: string, activityId: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const res = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: session } });
        if (res.status !== 200) return "pending";
        return ReportStatusResponseSchema.parse(await res.json()).status;
      },
      { timeout: 30_000, interval: 1_000 },
    )
    .toMatch(/ready|partial|failed/);
}

function countOf(table: string, column: string, id: string) {
  return one<{ n: number }>(env.DB, `SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = $id`, { id });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
});

describe("self-service account deletion (#233)", () => {
  test("deletion is reauth-gated: no sudo window and a wrong password both leave the account intact", async () => {
    const probe = await signup("閘門樣本");

    const denied = await call("/api/me", { method: "DELETE", headers: { Cookie: probe.session } });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("reauth_required");

    const badReauth = await call("/api/auth/reauth/password", {
      method: "POST",
      headers: { ...json, Cookie: probe.session },
      body: JSON.stringify({ password: "Wrong-Pass-9x!2026" }),
    });
    expect(badReauth.status).toBe(401);
    const stillDenied = await call("/api/me", { method: "DELETE", headers: { Cookie: probe.session } });
    expect(stillDenied.status).toBe(403);

    const alive = await call("/api/me", { headers: { Cookie: probe.session } });
    expect(str(await alive.json(), "id")).toBe(probe.id);
  });

  test("student deletion kills every session, answers 401 on re-login, cascades D1, zeroes chat and solo DO storage, and drops the avatar", async () => {
    const teacher = await signup("學生刪除班導");
    const created = await classroomWithActivity(teacher.session, "學生刪除班");
    const student = await registerStudent(created.code, "刪除學生");

    const joined = await call(`/api/activities/${created.activityId}`, { headers: { Cookie: student.cookie } });
    expect(joined.status).toBe(200);
    const thread = `${created.activityId}:${str(await joined.json(), "participantId")}`;
    await speak(thread, student.cookie, "幫我寫一個 python 排序");
    await waitForProjection(created.activityId);

    await registerSoloCredentials(student.userId);
    const soloThread = await createSoloThread(student.cookie, "刪除前的獨白");
    await soloSpeak(student.cookie, student.userId, soloThread);
    await uploadAvatar(student.cookie);

    const secondDevice = cookieOf(
      await call("/api/auth/login", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ email: student.email, password: STUDENT_PASSWORD }),
      }),
    );

    const socket = await agentUpgrade(`/agents/chat/${thread}`, student.cookie);
    const ws = await upgradedWebSocket(socket, "student chat websocket");
    const closed = closeCodeOf(ws);

    expect(await durableObjectEmpty(env.Chat, thread)).toBe(false);
    expect(await durableObjectEmpty(env.SoloChat, `${student.userId}:${soloThread}`)).toBe(false);
    expect(await avatarObjectCount(student.userId)).toBeGreaterThan(0);

    const reauthCookie = await reauthed(student.cookie, STUDENT_PASSWORD);
    const res = await deleteAccount(student.cookie, reauthCookie);
    expect(res.status).toBe(204);
    expect(await closed).toBe(1008);

    for (const session of [student.cookie, secondDevice]) {
      const me = await call("/api/me", { headers: { Cookie: session } });
      expect(me.status).toBe(200);
      expect(await me.json()).toBeNull();
    }
    const login = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: student.email, password: STUDENT_PASSWORD }),
    });
    expect(login.status).toBe(401);

    expect((await countOf("users", "id", student.userId))?.n).toBe(0);
    expect((await countOf("members", "user_id", student.userId))?.n).toBe(0);
    expect((await countOf("user_identities", "user_id", student.userId))?.n).toBe(0);
    expect((await countOf("solo_threads", "user_id", student.userId))?.n).toBe(0);
    expect((await countOf("teacher_keys", "user_id", student.userId))?.n).toBe(0);

    const participantRows = await one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid AND user_id = $id",
      { aid: created.activityId, id: student.userId },
    );
    expect(participantRows?.n).toBe(0);
    const readModel = await one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM chat_turn_events WHERE activity_id = $aid",
      { aid: created.activityId },
    );
    expect(readModel?.n).toBeGreaterThan(0);

    expect(await durableObjectEmpty(env.Chat, thread)).toBe(true);
    expect(await durableObjectEmpty(env.SoloChat, `${student.userId}:${soloThread}`)).toBe(true);
    expect(await avatarObjectCount(student.userId)).toBe(0);

    const freed = await call("/api/auth/signup", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: student.email, password: ACCOUNT_PASSWORD, name: "新主人", tosAccepted: true }),
    });
    expect(freed.status).toBe(200);
  });

  test("destroyData aborts an in-flight solo run and leaves no rows or alarm", async () => {
    const owner = await signup("獨白中止者");
    await registerCredentials(owner.id, SOLO_PROVIDER, "solo-model");
    const soloThread = await createSoloThread(owner.session, "中止中的獨白");
    const name = `${owner.id}:${soloThread}`;
    const stub = env.SoloChat.getByName(name);
    await runInDurableObject(stub, (instance) => {
      const faux = fauxProvider({ provider: SOLO_PROVIDER, models: [{ id: "solo-model" }], tokensPerSecond: 1 });
      faux.setResponses([fauxAssistantMessage(SLOW_REPLY)]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });
    await submitSlowTurn(`/agents/solo-chat/${name}`, owner.session);
    await expect
      .poll(() => runInDurableObject(stub, (instance) => instance.harness.session().busy()), {
        timeout: 10_000,
        interval: 50,
      })
      .toBe(true);
    const first = stub.destroyData();
    const second = stub.destroyData();
    await second;
    expect(await durableObjectEmpty(env.SoloChat, name)).toBe(true);
    await first;
  });

  test("destroyData aborts an in-flight chat run and leaves no rows or alarm", async () => {
    const teacher = await signup("對話中止班導");
    const created = await classroomWithActivity(teacher.session, "對話中止班");
    const student = await registerStudent(created.code, "對話中止學生");
    const joined = await call(`/api/activities/${created.activityId}`, { headers: { Cookie: student.cookie } });
    expect(joined.status).toBe(200);
    const thread = `${created.activityId}:${str(await joined.json(), "participantId")}`;
    await registerCredentials(teacher.id, "account-deletion-chat", "chat-model");
    const stub = env.Chat.getByName(thread);
    await runInDurableObject(stub, (instance) => {
      const faux = fauxProvider({
        provider: "account-deletion-chat",
        models: [{ id: "chat-model" }],
        tokensPerSecond: 1,
      });
      faux.setResponses([fauxAssistantMessage(SLOW_REPLY)]);
      registerTestProvider(instance.core.endpoint, faux.provider);
    });
    await submitSlowTurn(`/agents/chat/${thread}`, student.cookie);
    await expect
      .poll(() => runInDurableObject(stub, (instance) => instance.harness.session().busy()), {
        timeout: 10_000,
        interval: 50,
      })
      .toBe(true);
    const first = stub.destroyData();
    const second = stub.destroyData();
    await second;
    expect(await durableObjectEmpty(env.Chat, thread)).toBe(true);
    await first;
  });

  test("teacher deletion cascades owned classrooms and wipes their chat threads while students survive", {
    timeout: 120_000,
  }, async () => {
    const teacher = await signup("刪除班導");
    const created = await classroomWithActivity(teacher.session, "班導刪除班");
    const student = await registerStudent(created.code, "留下來的學生");

    const joined = await call(`/api/activities/${created.activityId}`, { headers: { Cookie: student.cookie } });
    expect(joined.status).toBe(200);
    const thread = `${created.activityId}:${str(await joined.json(), "participantId")}`;
    await speak(thread, student.cookie, "幫我寫一個 python 排序");
    await waitForProjection(created.activityId);

    await registerSoloCredentials(student.userId);
    const studentSolo = await createSoloThread(student.cookie, "學生自己的紀錄");
    await soloSpeak(student.cookie, student.userId, studentSolo);

    await uploadAvatar(teacher.session);
    const key = await call("/api/settings/keys/openrouter", {
      method: "PUT",
      headers: { ...json, Cookie: teacher.session },
      body: JSON.stringify({ key: "sk-or-v1-abcdefgh" }),
    });
    expect(key.status).toBe(200);

    const finished = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacher.session },
    });
    expect([200, 202]).toContain(finished.status);
    await waitForReportSettled(teacher.session, created.activityId);

    expect(await durableObjectEmpty(env.Chat, thread)).toBe(false);

    const reauthCookie = await reauthed(teacher.session);
    const res = await deleteAccount(teacher.session, reauthCookie);
    expect(res.status).toBe(204);

    expect((await countOf("users", "id", teacher.id))?.n).toBe(0);
    expect((await countOf("classrooms", "id", created.classroomId))?.n).toBe(0);
    expect((await countOf("activities", "id", created.activityId))?.n).toBe(0);
    expect((await countOf("teacher_keys", "user_id", teacher.id))?.n).toBe(0);
    expect(await avatarObjectCount(teacher.id)).toBe(0);
    expect(await durableObjectEmpty(env.Chat, thread)).toBe(true);

    const teacherLogin = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: teacher.email, password: ACCOUNT_PASSWORD }),
    });
    expect(teacherLogin.status).toBe(401);

    expect((await countOf("users", "id", student.userId))?.n).toBe(1);
    const studentLogin = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email: student.email, password: STUDENT_PASSWORD }),
    });
    expect(studentLogin.status).toBe(200);
    const soloList = await call("/api/solo/threads", { headers: { Cookie: cookieOf(studentLogin) } });
    expect(soloList.status).toBe(200);
    const soloThreads = z.array(SoloThreadSchema).parse(await soloList.json());
    expect(soloThreads).toEqual([
      { id: studentSolo, title: "學生自己的紀錄", createdAt: expect.any(String), updatedAt: expect.any(String) },
    ]);
    expect(await durableObjectEmpty(env.SoloChat, `${student.userId}:${studentSolo}`)).toBe(false);
  });

  test("a running owned activity blocks deletion; finishing it unblocks", async () => {
    const guard = await signup("活動防護班導");
    const created = await classroomWithActivity(guard.session, "防護班");

    const reauthCookie = await reauthed(guard.session);
    const denied = await deleteAccount(guard.session, reauthCookie);
    expect(denied.status).toBe(409);
    expect(str(await denied.json(), "code")).toBe("activity_running");

    const alive = await call("/api/me", { headers: { Cookie: guard.session } });
    expect(str(await alive.json(), "id")).toBe(guard.id);
    expect((await countOf("classrooms", "id", created.classroomId))?.n).toBe(1);

    const finished = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: guard.session },
    });
    expect([200, 202]).toContain(finished.status);
    await waitForReportSettled(guard.session, created.activityId);

    const reauthCookieAfter = await reauthed(guard.session);
    const res = await deleteAccount(guard.session, reauthCookieAfter);
    expect(res.status).toBe(204);
    expect((await countOf("classrooms", "id", created.classroomId))?.n).toBe(0);
  });

  test("teacher-slot test threads are wiped with their owner", { timeout: 120_000 }, async () => {
    const slotter = await signup("測試槽班導");
    const created = await classroomWithActivity(slotter.session, "測試槽班", undefined, "test");
    const slots = await call(`/api/activities/${created.activityId}/slots`, {
      method: "POST",
      headers: { ...json, Cookie: slotter.session },
      body: JSON.stringify({ count: 1 }),
    });
    expect(slots.status).toBe(201);
    const slotList = await call(`/api/activities/${created.activityId}/slots`, {
      headers: { Cookie: slotter.session },
    });
    const slotId = ActivitySlotsSchema.parse(await slotList.json()).slots[0]?.id;
    expect(slotId).toBeDefined();
    const slotThread = `${created.activityId}:${slotId}`;
    await speak(slotThread, slotter.session, "測試槽對話");

    const finished = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: slotter.session },
    });
    expect([200, 202]).toContain(finished.status);
    await waitForReportSettled(slotter.session, created.activityId);

    expect(await durableObjectEmpty(env.Chat, slotThread)).toBe(false);

    const reauthCookie = await reauthed(slotter.session);
    const res = await deleteAccount(slotter.session, reauthCookie);
    expect(res.status).toBe(204);
    expect(await durableObjectEmpty(env.Chat, slotThread)).toBe(true);
  });
});
