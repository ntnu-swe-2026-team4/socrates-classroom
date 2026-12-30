import { env } from "cloudflare:workers";
import { applyD1Migrations, runInDurableObject } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai";
import { call as orpcCall } from "@orpc/server";
import { createAuthRouter } from "@socrates/auth/orpc/router";
import { ApiError, GuestSoloSessionSchema, SoloThreadSchema } from "@socrates/contract";
import { encryptKey } from "@socrates/gateway/secret-box";
import { registerTestProvider } from "@socrates/gateway/endpoint/adapter";
import { all, batch, one, run } from "@socrates/lib/d1";
import { sweepExpiredAnonymousAccounts as sweepExpiredAnonymousRows } from "@socrates/lib/anonymous";
import { seedFixture } from "../src/seed";
import { authDevHandlers, authPortsOf } from "../src/orpc-auth";
import { sweepExpiredAnonymousAccounts } from "../src/revocation";
import {
  agentUpgrade,
  call,
  classroomWithActivity,
  closeCodeOf,
  cookieOf,
  field,
  frames,
  latestAssistantText,
  must,
  str,
  upgradedWebSocket,
  verifyPendingEmail,
} from "./helpers";

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };
const PASSWORD = "Pw7qx9Kz2Vt!mQe";

let teacherCookie: string;
let teacherId: string;
let classroomId: string;
let activityId: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacherCookie = cookieOf(login);
  teacherId = str(await login.json(), "id");
  const created = await classroomWithActivity(teacherCookie, "Anonymous account class");
  classroomId = created.classroomId;
  activityId = created.activityId;
});

async function startAnonymous(): Promise<{ cookie: string; userId: string; threadId: string }> {
  const res = await call("/api/solo/guest", {
    method: "POST",
    headers: json,
    body: JSON.stringify({}),
  });
  expect(res.status).toBe(200);
  const session = GuestSoloSessionSchema.parse(await res.json());
  return { cookie: cookieOf(res), userId: session.guestId, threadId: session.threadId };
}

async function joinAnonymousToFreshActivity(cookie: string): Promise<{ activityId: string; participantId: string }> {
  const created = await classroomWithActivity(teacherCookie, `Anonymous guest class ${crypto.randomUUID()}`);
  const res = await call("/api/join", {
    method: "POST",
    headers: { ...json, Cookie: cookie },
    body: JSON.stringify({ code: created.code, tosAccepted: true }),
  });
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(str(body, "kind")).toBe("guest");
  return { activityId: created.activityId, participantId: str(body, "participantId") };
}

async function openSocket(kind: "solo-chat" | "chat", name: string, cookie: string) {
  const socket = await upgradedWebSocket(
    await agentUpgrade(`/agents/${kind}/${name}`, cookie),
    `${kind} ${name} websocket`,
  );
  const rx = frames(socket);
  await rx.until((list) => list.some((m) => m.type === "event" && m.event === "hello"));
  socket.send(JSON.stringify({ id: "w", method: "watch", params: {} }));
  await rx.until((list) => list.some((m) => m.type === "event" && m.event === "view"));
  return { socket, rx };
}

async function matchedReply(
  socket: WebSocket,
  rx: ReturnType<typeof frames>,
  id: string,
  input: string,
): Promise<string> {
  socket.send(JSON.stringify({ id, method: "submit", params: { input } }));
  await rx.until((list) => list.some((m) => m.type === "response" && m.id === id && m.ok));
  await rx.until((list) => latestAssistantText(list).length > 0);
  return latestAssistantText(rx.list);
}

async function rejectedSubmit(
  socket: WebSocket,
  rx: ReturnType<typeof frames>,
  id: string,
  input: string,
): Promise<unknown> {
  socket.send(JSON.stringify({ id, method: "submit", params: { input } }));
  await rx.until((list) => list.some((m) => m.type === "response" && m.id === id && !m.ok));
  return rx.list.find((m) => m.type === "response" && m.id === id);
}

async function uploadAvatar(cookie: string): Promise<void> {
  const res = await call("/api/me/avatar", {
    method: "POST",
    headers: { "Content-Type": "image/jpeg", Cookie: cookie },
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

async function seedByokGuard(provider: string): Promise<void> {
  const now = new Date().toISOString();
  const enc = await encryptKey(env, `sk-${provider}`);
  const adminKeyId = `ak_${provider}`;
  await batch(env.DB, [
    {
      sql: `INSERT INTO admin_keys (id, provider_id, key_enc, last4, sort_order, updated_at, monthly_quota_usd, zdr_status, zdr_verified_at)
            VALUES ($id, $provider, $enc, 'agrd', 0, $now, 10, 'approved', strftime('%Y-%m-%d','now'))`,
      params: { id: adminKeyId, provider, enc, now },
    },
    {
      sql: `INSERT INTO admin_key_models (admin_key_id, model, sort_order, updated_at)
            VALUES ($id, 'admin-guard-model', 0, $now)`,
      params: { id: adminKeyId, now },
    },
    {
      sql: `INSERT INTO teacher_keys (user_id, provider_id, key_enc, last4, sort_order, updated_at)
            VALUES ($uid, $provider, $enc, 'tgrd', 0, $now)`,
      params: { uid: teacherId, provider, enc, now },
    },
    {
      sql: `INSERT INTO teacher_key_models (user_id, provider_id, model, sort_order, updated_at)
            VALUES ($uid, $provider, 'teacher-guard-model', 0, $now)`,
      params: { uid: teacherId, provider, now },
    },
  ]);
}

function registerGuardProvider(
  instance: { core: { endpoint: Parameters<typeof registerTestProvider>[0] } },
  provider: string,
) {
  const faux = fauxProvider({ provider, models: [{ id: "admin-guard-model" }, { id: "teacher-guard-model" }] });
  faux.setResponses([fauxAssistantMessage("BYOK_MUST_NOT_RUN")]);
  registerTestProvider(instance.core.endpoint, faux.provider);
}

describe("anonymous account authorization gate (#437, #979)", () => {
  test("anonymous accounts may chat, read own reports, participate in activities, and claim, but cannot manage classrooms or admin", async () => {
    const anonymous = await startAnonymous();
    const cookie = anonymous.cookie;
    expect(cookie.startsWith("socrates_session=")).toBe(true);

    const me = await call("/api/me", { headers: { Cookie: cookie } });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({
      id: anonymous.userId,
      isAnonymous: true,
      emailVerified: true,
    });

    const thread = await call("/api/solo/threads", {
      method: "POST",
      headers: { ...json, Cookie: cookie },
      body: JSON.stringify({ title: "Anonymous history" }),
    });
    expect(thread.status).toBe(201);
    expect(SoloThreadSchema.parse(await thread.json()).id).toBeTruthy();

    const lookup = await call("/api/lookup", {
      method: "POST",
      headers: { ...json, Cookie: cookie },
      body: JSON.stringify({ term: "正義" }),
    });
    expect(lookup.status).toBe(200);

    const join = await call("/api/join", {
      method: "POST",
      headers: { ...json, Cookie: cookie },
      body: JSON.stringify({
        code: (
          await one<{ join_code: string }>(env.DB, "SELECT join_code FROM classrooms WHERE id = $id", {
            id: classroomId,
          })
        )?.join_code,
        tosAccepted: true,
      }),
    });
    expect(join.status).toBe(200);
    const joined = await join.json();
    expect(str(joined, "kind")).toBe("guest");

    const info = await call(`/api/activities/${activityId}`, { headers: { Cookie: cookie } });
    expect(info.status).toBe(200);
    expect(str(await info.json(), "participantKind")).toBe("guest");

    const report = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: cookie } });
    expect(report.status).toBe(200);

    const denied: Array<[string, string, unknown?]> = [
      ["POST", "/api/classrooms", { name: "Forbidden class" }],
      ["POST", `/api/classrooms/${classroomId}/activities`, { topicId: "t_any" }],
      ["POST", "/api/topics", { title: "x", statement: "y", prompts: [] }],
      ["POST", `/api/classrooms/${classroomId}/invites`, { scope: "classroom" }],
      ["GET", "/api/settings/keys"],
      ["GET", "/api/settings/routing"],
      ["GET", "/api/admin/overview"],
    ];
    for (const [method, path, body] of denied) {
      const res = await call(path, {
        method,
        headers: { ...json, Cookie: cookie },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      expect(res.status, `${method} ${path}`).toBe(403);
      expect(str(await res.json(), "code"), `${method} ${path}`).toBe("forbidden");
    }
  });
});

describe("anonymous account claim (#979)", () => {
  test("binding email + password promotes the same user_id and keeps chat and activity history", async () => {
    const anonymous = await startAnonymous();
    const thread = await call("/api/solo/threads", {
      method: "POST",
      headers: { ...json, Cookie: anonymous.cookie },
      body: JSON.stringify({ title: "Claimed history" }),
    });
    expect(thread.status).toBe(201);
    const threadId = str(await thread.json(), "id");

    const join = await call("/api/join", {
      method: "POST",
      headers: { ...json, Cookie: anonymous.cookie },
      body: JSON.stringify({
        code: (
          await one<{ join_code: string }>(env.DB, "SELECT join_code FROM classrooms WHERE id = $id", {
            id: classroomId,
          })
        )?.join_code,
        tosAccepted: true,
      }),
    });
    expect(join.status).toBe(200);
    const participantId = str(await join.json(), "participantId");

    const email = `claim-${crypto.randomUUID()}@socrates.tw`;
    const bind = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: anonymous.cookie },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    expect(bind.status).toBe(200);
    expect(field(await bind.json(), "verified")).toBe(false);

    const pending = must(
      await one<{
        is_anonymous: number;
        anonymous_expires_at: number | null;
        pending_email: string | null;
        pending_password_hash: string | null;
      }>(
        env.DB,
        "SELECT is_anonymous, anonymous_expires_at, pending_email, pending_password_hash FROM users WHERE id = $id",
        { id: anonymous.userId },
      ),
      "pending user",
    );
    expect(pending.is_anonymous).toBe(1);
    expect(pending.anonymous_expires_at).not.toBeNull();
    expect(pending.pending_email).toBe(email);
    expect(pending.pending_password_hash).not.toBeNull();

    const beforeVerify = await call("/api/me", { headers: { Cookie: anonymous.cookie } });
    expect(await beforeVerify.json()).toMatchObject({
      id: anonymous.userId,
      isAnonymous: true,
    });

    const verify = await verifyPendingEmail(anonymous.userId, email);
    expect(verify.status).toBe(204);

    const promoted = must(
      await one<{
        is_anonymous: number;
        anonymous_expires_at: number | null;
        email: string;
        password_hash: string;
        email_verified_at: string | null;
      }>(
        env.DB,
        "SELECT is_anonymous, anonymous_expires_at, email, password_hash, email_verified_at FROM users WHERE id = $id",
        { id: anonymous.userId },
      ),
      "promoted user",
    );
    expect(promoted.is_anonymous).toBe(0);
    expect(promoted.anonymous_expires_at).toBeNull();
    expect(promoted.email).toBe(email);
    expect(promoted.password_hash).not.toBeNull();
    expect(promoted.email_verified_at).not.toBeNull();

    const afterVerify = await call("/api/me", { headers: { Cookie: anonymous.cookie } });
    expect(await afterVerify.json()).toMatchObject({
      id: anonymous.userId,
      isAnonymous: false,
      emailVerified: true,
    });

    const threads = SoloThreadSchema.array().parse(
      await (await call("/api/solo/threads", { headers: { Cookie: anonymous.cookie } })).json(),
    );
    expect(threads.map((entry) => entry.id)).toContain(threadId);

    const activity = await call(`/api/activities/${activityId}`, { headers: { Cookie: anonymous.cookie } });
    expect(activity.status).toBe(200);
    expect(str(await activity.json(), "participantId")).toBe(participantId);

    const login = await call("/api/auth/login", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    expect(login.status).toBe(200);
    expect(str(await login.json(), "id")).toBe(anonymous.userId);
  });

  test("an anonymous account can cancel a pending bind without reauth and restage a corrected address", async () => {
    const anonymous = await startAnonymous();
    const typo = `anon-typo-${crypto.randomUUID()}@socrates.tw`;
    const corrected = `anon-fixed-${crypto.randomUUID()}@socrates.tw`;
    const bind = (email: string) =>
      call("/api/me/identities/email", {
        method: "POST",
        headers: { ...json, Cookie: anonymous.cookie },
        body: JSON.stringify({ email, password: PASSWORD }),
      });
    const first = await bind(typo);
    expect(first.status).toBe(200);
    expect(field(await first.json(), "verified")).toBe(false);
    const staged = must(
      await one<{
        is_anonymous: number;
        pending_email: string | null;
        pending_email_at: string | null;
        pending_password_hash: string | null;
      }>(
        env.DB,
        "SELECT is_anonymous, pending_email, pending_email_at, pending_password_hash FROM users WHERE id = $id",
        { id: anonymous.userId },
      ),
      "staged anonymous user",
    );
    expect(staged.is_anonymous).toBe(1);
    expect(staged.pending_email).toBe(typo);
    expect(staged.pending_email_at).not.toBeNull();
    expect(staged.pending_password_hash).not.toBeNull();

    const cancel = await call("/api/me/email/change/cancel", {
      method: "POST",
      headers: { ...json, Cookie: anonymous.cookie },
      body: "{}",
    });
    expect(cancel.status).toBe(204);
    expect(
      await one(
        env.DB,
        "SELECT is_anonymous, pending_email, pending_email_at, pending_password_hash FROM users WHERE id = $id",
        { id: anonymous.userId },
      ),
    ).toEqual({
      is_anonymous: 1,
      pending_email: null,
      pending_email_at: null,
      pending_password_hash: null,
    });

    const second = await bind(corrected);
    expect(second.status).toBe(200);
    expect(
      must(
        await one<{ pending_email: string | null }>(env.DB, "SELECT pending_email FROM users WHERE id = $id", {
          id: anonymous.userId,
        }),
        "restaged anonymous user",
      ).pending_email,
    ).toBe(corrected);
    expect((await verifyPendingEmail(anonymous.userId, corrected)).status).toBe(204);
    expect(
      await one<{ email: string | null; is_anonymous: number; anonymous_expires_at: number | null }>(
        env.DB,
        "SELECT email, is_anonymous, anonymous_expires_at FROM users WHERE id = $id",
        { id: anonymous.userId },
      ),
    ).toEqual({ email: corrected, is_anonymous: 0, anonymous_expires_at: null });
  });

  test("cancelling a pending email still requires reauth for non-anonymous accounts", async () => {
    const denied = await call("/api/me/email/change/cancel", {
      method: "POST",
      headers: { ...json, Cookie: teacherCookie },
      body: "{}",
    });
    expect(denied.status).toBe(403);
    expect(str(await denied.json(), "code")).toBe("reauth_required");
  });

  test("expired anonymous sessions stop authenticating", async () => {
    const anonymous = await startAnonymous();
    await run(env.DB, "UPDATE users SET anonymous_expires_at = $at WHERE id = $id", {
      id: anonymous.userId,
      at: Date.now() - 1_000,
    });
    const me = await call("/api/me", { headers: { Cookie: anonymous.cookie } });
    expect(me.status).toBe(200);
    expect(await me.json()).toBeNull();
  });

  test("expired anonymous accounts cannot complete email claim verification", async () => {
    const anonymous = await startAnonymous();
    const email = `expired-claim-${crypto.randomUUID()}@socrates.tw`;
    const bind = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: anonymous.cookie },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    expect(bind.status).toBe(200);
    await run(env.DB, "UPDATE users SET anonymous_expires_at = $at WHERE id = $id", {
      id: anonymous.userId,
      at: Date.now() - 1_000,
    });

    const verify = await verifyPendingEmail(anonymous.userId, email);
    expect(verify.status).toBe(400);
    expect(str(await verify.json(), "code")).toBe("verify_token_invalid");
    expect(
      await one<{ is_anonymous: number; email: string | null; email_verified_at: string | null }>(
        env.DB,
        "SELECT is_anonymous, email, email_verified_at FROM users WHERE id = $id",
        { id: anonymous.userId },
      ),
    ).toEqual({ is_anonymous: 1, email: null, email_verified_at: null });
  });

  test("guarded anonymous me.delete returns 409 conflict and preserves a concurrently claimed account", async () => {
    const anonymous = await startAnonymous();
    const email = `race-delete-${crypto.randomUUID()}@socrates.tw`;
    const bind = await call("/api/me/identities/email", {
      method: "POST",
      headers: { ...json, Cookie: anonymous.cookie },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    expect(bind.status).toBe(200);
    expect((await verifyPendingEmail(anonymous.userId, email)).status).toBe(204);

    let deletedUserData = false;
    const basePorts = authPortsOf(env);
    const router = createAuthRouter(authDevHandlers);
    const error = await orpcCall(router.me.delete, undefined, {
      context: {
        lang: "en",
        principal: {
          kind: "ok",
          user: {
            id: anonymous.userId,
            name: "Guest",
            isAdmin: false,
            emailVerified: true,
            isAnonymous: true,
          },
          version: 0,
          expiresAt: Date.now() + 60_000,
        },
        cookieHeader: anonymous.cookie,
        url: "http://localhost/api/me",
        connectingIp: undefined,
        idempotencyKey: undefined,
        waitUntil: undefined,
        resHeaders: new Headers(),
        authPorts: {
          ...basePorts,
          deleteUserData: async () => {
            deletedUserData = true;
          },
        },
      },
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "conflict" });
    expect(deletedUserData).toBe(false);
    expect(
      await one<{ is_anonymous: number; email: string | null }>(
        env.DB,
        "SELECT is_anonymous, email FROM users WHERE id = $id",
        { id: anonymous.userId },
      ),
    ).toEqual({ is_anonymous: 0, email });
  });
});

describe("expired anonymous account sweep (#979)", () => {
  test("deletes expired accounts but detaches and preserves activity participants and report rows", async () => {
    const join = await call("/api/join", {
      method: "POST",
      headers: json,
      body: JSON.stringify({
        code: (
          await one<{ join_code: string }>(env.DB, "SELECT join_code FROM classrooms WHERE id = $id", {
            id: classroomId,
          })
        )?.join_code,
        name: "Expiring guest",
        tosAccepted: true,
      }),
    });
    expect(join.status).toBe(200);
    const participantId = str(await join.json(), "participantId");
    const participantUser = must(
      await one<{ user_id: string }>(
        env.DB,
        "SELECT user_id FROM activity_participants WHERE activity_id = $aid AND id = $pid",
        { aid: activityId, pid: participantId },
      ),
      "participant user",
    );
    const at = new Date().toISOString();
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
       VALUES ($aid, 'pending', 1, $at, $at)
       ON CONFLICT(activity_id) DO UPDATE SET updated_at = $at`,
      { aid: activityId, at },
    );
    await run(env.DB, "UPDATE users SET anonymous_expires_at = $at WHERE id = $id", {
      id: participantUser.user_id,
      at: Date.now() - 1_000,
    });
    const live = await startAnonymous();

    const deleted = await sweepExpiredAnonymousRows(env.DB);
    expect(deleted).toContain(participantUser.user_id);
    expect(deleted).not.toContain(live.userId);

    expect(await one(env.DB, "SELECT id FROM users WHERE id = $id", { id: participantUser.user_id })).toBeNull();
    expect(await one(env.DB, "SELECT id FROM users WHERE id = $id", { id: live.userId })).not.toBeNull();
    const participant = await one<{ user_id: string | null; kind: string }>(
      env.DB,
      "SELECT user_id, kind FROM activity_participants WHERE activity_id = $aid AND id = $pid",
      { aid: activityId, pid: participantId },
    );
    expect(participant).toEqual({ user_id: null, kind: "guest" });
    expect(
      await one(env.DB, "SELECT activity_id FROM reports WHERE activity_id = $aid", { aid: activityId }),
    ).not.toBeNull();
  });

  test("wipes expired anonymous SoloChat and Chat DO storage and R2 avatars", async () => {
    const anonymous = await startAnonymous();
    const joined = await joinAnonymousToFreshActivity(anonymous.cookie);
    const { activityId: joinedActivityId, participantId } = joined;
    const soloName = `${anonymous.userId}:${anonymous.threadId}`;
    const chatName = `${joinedActivityId}:${participantId}`;
    const solo = await openSocket("solo-chat", soloName, anonymous.cookie);
    await matchedReply(solo.socket, solo.rx, "s1", "匿名到期前的獨白");
    solo.socket.close();
    const chat = await openSocket("chat", chatName, anonymous.cookie);
    await matchedReply(chat.socket, chat.rx, "c1", "匿名到期前的討論");
    chat.socket.close();
    await uploadAvatar(anonymous.cookie);

    expect(await durableObjectEmpty(env.SoloChat, soloName)).toBe(false);
    expect(await durableObjectEmpty(env.Chat, chatName)).toBe(false);
    expect(await avatarObjectCount(anonymous.userId)).toBeGreaterThan(0);

    await run(env.DB, "UPDATE users SET anonymous_expires_at = $at WHERE id = $id", {
      id: anonymous.userId,
      at: Date.now() - 1_000,
    });
    const deleted = await sweepExpiredAnonymousAccounts(env);
    expect(deleted).toBeGreaterThan(0);

    expect(await one(env.DB, "SELECT id FROM users WHERE id = $id", { id: anonymous.userId })).toBeNull();
    expect(await durableObjectEmpty(env.SoloChat, soloName)).toBe(true);
    expect(await durableObjectEmpty(env.Chat, chatName)).toBe(true);
    expect(await avatarObjectCount(anonymous.userId)).toBe(0);
    expect(
      await one<{ user_id: string | null; kind: string }>(
        env.DB,
        "SELECT user_id, kind FROM activity_participants WHERE activity_id = $aid AND id = $pid",
        { aid: joinedActivityId, pid: participantId },
      ),
    ).toEqual({ user_id: null, kind: "guest" });
  });

  test("anonymous self-deletion wipes Chat and SoloChat DO storage and R2 avatars without reauth", async () => {
    const anonymous = await startAnonymous();
    const joined = await joinAnonymousToFreshActivity(anonymous.cookie);
    const soloName = `${anonymous.userId}:${anonymous.threadId}`;
    const chatName = `${joined.activityId}:${joined.participantId}`;
    const solo = await openSocket("solo-chat", soloName, anonymous.cookie);
    await matchedReply(solo.socket, solo.rx, "s1", "匿名刪除前的獨白");
    solo.socket.close();
    const chat = await openSocket("chat", chatName, anonymous.cookie);
    await matchedReply(chat.socket, chat.rx, "c1", "匿名刪除前的討論");
    chat.socket.close();
    await uploadAvatar(anonymous.cookie);

    expect(await durableObjectEmpty(env.SoloChat, soloName)).toBe(false);
    expect(await durableObjectEmpty(env.Chat, chatName)).toBe(false);
    expect(await avatarObjectCount(anonymous.userId)).toBeGreaterThan(0);

    const deleted = await call("/api/me", { method: "DELETE", headers: { Cookie: anonymous.cookie } });
    expect(deleted.status).toBe(204);
    expect(await one(env.DB, "SELECT id FROM users WHERE id = $id", { id: anonymous.userId })).toBeNull();
    expect(await durableObjectEmpty(env.SoloChat, soloName)).toBe(true);
    expect(await durableObjectEmpty(env.Chat, chatName)).toBe(true);
    expect(await avatarObjectCount(anonymous.userId)).toBe(0);
  });
});

describe("expired anonymous WebSocket enforcement (#979)", () => {
  test("an expired or swept anonymous account cannot submit on an open SoloChat socket and never falls back to BYOK", async () => {
    const provider = "anon-guard-solo";
    await seedByokGuard(provider);
    const anonymous = await startAnonymous();
    const soloName = `${anonymous.userId}:${anonymous.threadId}`;
    const stub = env.SoloChat.getByName(soloName);
    await runInDurableObject(stub, (instance) => registerGuardProvider(instance, provider));
    const { socket, rx } = await openSocket("solo-chat", soloName, anonymous.cookie);
    try {
      const reply = await matchedReply(socket, rx, "s1", "如果規則不公平，應該遵守嗎？");
      expect(reply).not.toContain("BYOK_MUST_NOT_RUN");
      expect(await all(env.DB, "SELECT id FROM admin_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
      expect(await all(env.DB, "SELECT id FROM teacher_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );

      await run(env.DB, "UPDATE users SET anonymous_expires_at = $at WHERE id = $id", {
        id: anonymous.userId,
        at: Date.now() - 1_000,
      });
      expect(await runInDurableObject(stub, (instance) => instance.core.credentialScope())).toEqual({
        kind: "platform_only",
      });
      expect(await rejectedSubmit(socket, rx, "s2", "過期後還能發言嗎？")).toMatchObject({
        ok: false,
        error: { code: "SubmitForbidden" },
      });
      expect(await all(env.DB, "SELECT id FROM admin_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
      expect(await all(env.DB, "SELECT id FROM teacher_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );

      const closed = closeCodeOf(socket);
      await sweepExpiredAnonymousAccounts(env);
      expect(await closed).toBe(1008);
      expect(await durableObjectEmpty(env.SoloChat, soloName)).toBe(true);
      expect(await runInDurableObject(stub, (instance) => instance.core.credentialScope())).toEqual({
        kind: "platform_only",
      });
    } finally {
      socket.close();
    }
  });

  test("an expired or swept anonymous account cannot submit on an open Chat socket and never falls back to BYOK", async () => {
    const provider = "anon-guard-chat";
    await seedByokGuard(provider);
    const anonymous = await startAnonymous();
    const joined = await joinAnonymousToFreshActivity(anonymous.cookie);
    const chatName = `${joined.activityId}:${joined.participantId}`;
    const stub = env.Chat.getByName(chatName);
    await runInDurableObject(stub, (instance) => registerGuardProvider(instance, provider));
    const { socket, rx } = await openSocket("chat", chatName, anonymous.cookie);
    try {
      const reply = await matchedReply(socket, rx, "c1", "我支持功利主義。");
      expect(reply).not.toContain("BYOK_MUST_NOT_RUN");
      expect(await all(env.DB, "SELECT id FROM admin_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
      expect(await all(env.DB, "SELECT id FROM teacher_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
      expect(await runInDurableObject(stub, (instance) => instance.core.credentialScope())).toEqual({
        kind: "platform_only",
      });

      await run(env.DB, "UPDATE users SET anonymous_expires_at = $at WHERE id = $id", {
        id: anonymous.userId,
        at: Date.now() - 1_000,
      });
      expect(await runInDurableObject(stub, (instance) => instance.core.credentialScope())).toEqual({
        kind: "platform_only",
      });
      expect(await rejectedSubmit(socket, rx, "c2", "過期後還能發言嗎？")).toMatchObject({
        ok: false,
        error: { code: "SubmitForbidden" },
      });
      expect(await all(env.DB, "SELECT id FROM admin_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );
      expect(await all(env.DB, "SELECT id FROM teacher_key_usage WHERE provider_id = $provider", { provider })).toEqual(
        [],
      );

      const closed = closeCodeOf(socket);
      await sweepExpiredAnonymousAccounts(env);
      expect(await closed).toBe(1008);
      expect(await durableObjectEmpty(env.Chat, chatName)).toBe(true);
      expect(await runInDurableObject(stub, (instance) => instance.core.credentialScope())).toEqual({
        kind: "platform_only",
      });
    } finally {
      socket.close();
    }
  });
});
