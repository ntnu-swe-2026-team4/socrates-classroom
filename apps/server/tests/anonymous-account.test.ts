import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, test } from "vitest";
import { GuestSoloSessionSchema, SoloThreadSchema } from "@socrates/contract";
import { one, run } from "@socrates/lib/d1";
import { sweepExpiredAnonymousAccounts } from "@socrates/lib/anonymous";
import { seedFixture } from "../src/seed";
import { call, classroomWithActivity, cookieOf, field, must, str, verifyPendingEmail } from "./helpers";

const migrations = inject("d1Migrations");
const json = { "Content-Type": "application/json" };
const PASSWORD = "Pw7qx9Kz2Vt!mQe";

let teacherCookie: string;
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

    const deleted = await sweepExpiredAnonymousAccounts(env.DB);
    expect(deleted).toBeGreaterThan(0);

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
});
