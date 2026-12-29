import {
  ActivityInfoSchema,
  ActivityLiveSchema,
  ClassroomDispositionPageSchema,
  ClassroomDispositionSchema,
  DispositionTargetsSchema,
  ReportStatusResponseSchema,
  SOCRATES_WS_PROTOCOL,
} from "@socrates/contract";
import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, expect, inject, it } from "vitest";
import { all, one, run } from "@socrates/lib/d1";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  errorFrameOf,
  frames,
  must,
  participantIdOf,
  registerStudent,
  routeAgentRequest,
  speak,
  startActivity,
  str,
  systemTopicId,
} from "./helpers";

function request(path: string, cookie: string, method = "GET", body?: object) {
  return call(`/api${path}`, {
    method,
    headers: { Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function openChat(thread: string, cookie: string) {
  const response = await routeAgentRequest(
    new Request(`https://example.com/agents/chat/${thread}`, {
      headers: { Upgrade: "websocket", "Sec-WebSocket-Protocol": SOCRATES_WS_PROTOCOL, Cookie: cookie },
    }),
    env,
  );
  expect(response?.status).toBe(101);
  const socket = must(response?.webSocket, "chat websocket");
  socket.accept();
  const rx = frames(socket);
  await rx.until((list) => list.some((message) => message.type === "event" && message.event === "hello"));
  socket.send(JSON.stringify({ id: "watch", method: "watch", params: {} }));
  await rx.until((list) => list.some((message) => message.type === "event" && message.event === "view"));
  return { socket, rx };
}

const migrations = inject("d1Migrations");
let owner: string;
let ownerId: string;
let admin: string;
let adminId: string;
let topicId: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const ownerLogin = await request("/auth/login", "", "POST", { email: "demo@socrates.tw", password: "demo-demo" });
  expect(ownerLogin.status).toBe(200);
  owner = cookieOf(ownerLogin);
  ownerId = str(await ownerLogin.json(), "id");
  const adminLogin = await request("/auth/login", "", "POST", { email: "admin@socrates.tw", password: "demo-demo" });
  expect(adminLogin.status).toBe(200);
  admin = cookieOf(adminLogin);
  adminId = str(await adminLogin.json(), "id");
  topicId = await systemTopicId(owner);
});

it("records classroom-scoped dispositions with audit metadata and enforces operator permissions", async () => {
  const room = await classroomWithActivity(owner, "Disposition audit", topicId);
  const other = await classroomWithActivity(owner, "Other disposition room", topicId);
  const student = await registerStudent(room.code, "Learner");
  const path = `/classrooms/${room.classroomId}/dispositions`;
  expect((await request(path, "")).status).toBe(401);
  expect((await request(path, student.cookie)).status).toBe(403);
  expect(
    (await request(path, student.cookie, "POST", { userId: student.userId, action: "ban", reason: "x" })).status,
  ).toBe(403);
  expect((await request(path, owner, "POST", { userId: student.userId, action: "ban", reason: "  " })).status).toBe(
    422,
  );
  expect(
    (await request(path, owner, "POST", { userId: student.userId, action: "mute", reason: "No expiry" })).status,
  ).toBe(422);
  expect(
    (
      await request(path, owner, "POST", {
        userId: student.userId,
        action: "ban",
        expiresAt: new Date().toISOString(),
        reason: "Ban with expiry",
      })
    ).status,
  ).toBe(422);
  expect(
    (
      await request(`/classrooms/${other.classroomId}/dispositions`, owner, "POST", {
        userId: student.userId,
        action: "ban",
        reason: "Not in this room",
      })
    ).status,
  ).toBe(404);
  expect((await request(path, owner, "POST", { userId: ownerId, action: "ban", reason: "Target self" })).status).toBe(
    409,
  );
  expect(
    (await request(path, admin, "POST", { userId: ownerId, action: "ban", reason: "Target the teacher" })).status,
  ).toBe(404);
  const future = new Date(Date.now() + 3_600_000).toISOString();
  const created = await request(path, owner, "POST", {
    userId: student.userId,
    action: "mute",
    reason: "Repeated interruption",
    expiresAt: future,
  });
  expect(created.status).toBe(201);
  const mute = ClassroomDispositionSchema.parse(await created.json());
  expect(mute).toMatchObject({
    classroomId: room.classroomId,
    userId: student.userId,
    actorId: ownerId,
    action: "mute",
    reason: "Repeated interruption",
    expiresAt: future,
    revokedAt: null,
    revokedBy: null,
    status: "active",
  });
  expect(
    (await request(path, owner, "POST", { userId: student.userId, action: "ban", reason: "Second active disposition" }))
      .status,
  ).toBe(409);
  const targets = DispositionTargetsSchema.parse(
    await (await request(`/classrooms/${room.classroomId}/disposition-targets`, owner)).json(),
  );
  expect(targets.classroomName).toBe("Disposition audit");
  expect(targets.items.find((item) => item.userId === student.userId)).toMatchObject({
    userId: student.userId,
    name: "Learner",
    restriction: {
      id: mute.id,
      action: "mute",
      reason: "Repeated interruption",
      expiresAt: future,
    },
  });
  const history = ClassroomDispositionPageSchema.parse(await (await request(path, owner)).json());
  expect(history.items).toEqual([
    expect.objectContaining({
      id: mute.id,
      userName: "Learner",
      actorName: "林老師",
      revokedByName: null,
      action: "mute",
      reason: "Repeated interruption",
    }),
  ]);
  const columns = await all<{ name: string }>(env.DB, "PRAGMA table_info(violation_dispositions)");
  expect(columns.map((column) => column.name)).toEqual([
    "id",
    "classroom_id",
    "target_user_id",
    "actor_id",
    "action",
    "reason",
    "created_at",
    "expires_at",
    "revoked_at",
    "revoked_by",
  ]);
  expect((await request(`${path}/${mute.id}/revoke`, student.cookie, "POST")).status).toBe(403);
  const revoked = ClassroomDispositionSchema.parse(
    await (await request(`${path}/${mute.id}/revoke`, admin, "POST")).json(),
  );
  expect(revoked).toMatchObject({ id: mute.id, status: "revoked", revokedBy: adminId });
  expect(await (await request(`${path}/${mute.id}/revoke`, owner, "POST")).json()).toEqual(revoked);
  const ban = ClassroomDispositionSchema.parse(
    await (
      await request(path, admin, "POST", { userId: student.userId, action: "ban", reason: "Repeated abuse" })
    ).json(),
  );
  expect(ban).toMatchObject({
    classroomId: room.classroomId,
    userId: student.userId,
    actorId: adminId,
    action: "ban",
    reason: "Repeated abuse",
    expiresAt: null,
    status: "active",
  });
  expect((await request(`/classrooms/${other.classroomId}/dispositions`, admin)).status).toBe(200);
});

it("enforces mutes and classroom bans on live submissions and keeps them scoped to one classroom", async () => {
  const room = await classroomWithActivity(owner, "Enforced classroom", topicId);
  const other = await classroomWithActivity(owner, "Unaffected classroom", topicId);
  const student = await registerStudent(room.code, "Participant");
  const participantId = await participantIdOf(room.activityId, student.cookie);
  const thread = `${room.activityId}:${participantId}`;
  await speak(thread, student.cookie, "先講一句正常的話");
  const path = `/classrooms/${room.classroomId}/dispositions`;
  const mute = ClassroomDispositionSchema.parse(
    await (
      await request(path, owner, "POST", {
        userId: student.userId,
        action: "mute",
        reason: "Temporary timeout",
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      })
    ).json(),
  );
  const info = ActivityInfoSchema.parse(await (await request(`/activities/${room.activityId}`, student.cookie)).json());
  expect(info.restriction).toEqual({ kind: "mute", expiresAt: mute.expiresAt });
  const mutedSocket = await openChat(thread, student.cookie);
  mutedSocket.socket.send(JSON.stringify({ id: "muted", method: "submit", params: { input: "被禁言還能送嗎" } }));
  await mutedSocket.rx.until((list) => list.some((message) => message.type === "response" && message.id === "muted"));
  expect(errorFrameOf(mutedSocket.rx.list, "muted")?.error.code).toBe("ClassroomMuted");
  mutedSocket.socket.send(JSON.stringify({ id: "muted-btw", method: "btw", params: {} }));
  await mutedSocket.rx.until((list) =>
    list.some((message) => message.type === "response" && message.id === "muted-btw"),
  );
  expect(errorFrameOf(mutedSocket.rx.list, "muted-btw")?.error.code).toBe("ClassroomMuted");
  mutedSocket.socket.close();
  expect((await request(`${path}/${mute.id}/revoke`, owner, "POST")).status).toBe(200);
  await speak(thread, student.cookie, "解除之後可以再送一則");
  const ban = ClassroomDispositionSchema.parse(
    await (
      await request(path, owner, "POST", { userId: student.userId, action: "ban", reason: "Repeated abuse" })
    ).json(),
  );
  const bannedSocket = await openChat(thread, student.cookie);
  bannedSocket.socket.send(JSON.stringify({ id: "banned", method: "submit", params: { input: "被禁止還能送嗎" } }));
  await bannedSocket.rx.until((list) => list.some((message) => message.type === "response" && message.id === "banned"));
  expect(errorFrameOf(bannedSocket.rx.list, "banned")?.error.code).toBe("ClassroomBanned");
  bannedSocket.socket.send(JSON.stringify({ id: "banned-btw", method: "btw", params: {} }));
  await bannedSocket.rx.until((list) =>
    list.some((message) => message.type === "response" && message.id === "banned-btw"),
  );
  expect(errorFrameOf(bannedSocket.rx.list, "banned-btw")?.error.code).toBe("ClassroomBanned");
  bannedSocket.socket.close();
  const bannedInfo = ActivityInfoSchema.parse(
    await (await request(`/activities/${room.activityId}`, student.cookie)).json(),
  );
  expect(bannedInfo.restriction).toEqual({ kind: "ban" });
  expect(
    (
      await request("/join", student.cookie, "POST", {
        code: room.code,
        activityId: room.activityId,
        tosAccepted: true,
      })
    ).status,
  ).toBe(403);
  expect(
    (await request(`/classrooms/${room.classroomId}/posts`, student.cookie, "POST", { body: "Blocked post" })).status,
  ).toBe(403);
  const nextActivity = await startActivity(owner, room.classroomId, topicId);
  expect((await request(`/activities/${nextActivity.activityId}`, student.cookie)).status).toBe(403);
  const otherJoined = await request("/join", student.cookie, "POST", { code: other.code, tosAccepted: true });
  expect(otherJoined.status).toBe(200);
  expect((await request(`/activities/${other.activityId}`, student.cookie)).status).toBe(200);
  expect((await request(`${path}/${ban.id}/revoke`, owner, "POST")).status).toBe(200);
  expect(
    (
      await request("/join", student.cookie, "POST", {
        code: room.code,
        activityId: room.activityId,
        tosAccepted: true,
      })
    ).status,
  ).toBe(200);
  expect(
    (await request(`/classrooms/${room.classroomId}/posts`, student.cookie, "POST", { body: "Allowed again" })).status,
  ).toBe(201);
  const active = await one<{ expires_at: string | null }>(
    env.DB,
    "SELECT expires_at FROM violation_dispositions WHERE id = $id",
    { id: mute.id },
  );
  expect(active?.expires_at).toBe(mute.expiresAt);
  const expired = await run(
    env.DB,
    `INSERT INTO violation_dispositions (id, classroom_id, target_user_id, actor_id, action, reason, created_at, expires_at)
     VALUES ('expired-check', $cid, $uid, $actor, 'mute', 'Expired earlier', '2020-01-01T00:00:00.000Z', '2020-01-01T01:00:00.000Z')`,
    { cid: room.classroomId, uid: student.userId, actor: ownerId },
  );
  expect(expired.meta.changes).toBe(1);
  expect((await request(`/activities/${room.activityId}`, student.cookie)).status).toBe(200);
  const expiredInfo = ActivityInfoSchema.parse(
    await (await request(`/activities/${room.activityId}`, student.cookie)).json(),
  );
  expect(expiredInfo.restriction).toBeUndefined();
});

it("shows disposition status live and in the teacher report without storing transcript text", async () => {
  const room = await classroomWithActivity(owner, "Report dispositions", topicId);
  const student = await registerStudent(room.code, "Report subject");
  const participantId = await participantIdOf(room.activityId, student.cookie);
  const thread = `${room.activityId}:${participantId}`;
  await speak(thread, student.cookie, "SECRET_TRANSCRIPT_PHRASE");
  const mute = ClassroomDispositionSchema.parse(
    await (
      await request(`/classrooms/${room.classroomId}/dispositions`, owner, "POST", {
        userId: student.userId,
        action: "mute",
        reason: "Recorded without transcript",
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      })
    ).json(),
  );
  const live = ActivityLiveSchema.parse(await (await request(`/activities/${room.activityId}/live`, owner)).json());
  const studentLive = live.students.find((entry) => entry.id === participantId);
  expect(studentLive).toMatchObject({
    userId: student.userId,
    restriction: {
      id: mute.id,
      action: "mute",
      reason: "Recorded without transcript",
      expiresAt: mute.expiresAt,
    },
  });
  expect(JSON.stringify(live)).not.toContain("SECRET_TRANSCRIPT_PHRASE");
  const at = new Date().toISOString();
  await run(
    env.DB,
    `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
     VALUES ($aid, 'partial', $teacher, $students, $at, $at)`,
    {
      aid: room.activityId,
      at,
      teacher: JSON.stringify({ topicTitle: "Disposition topic", classReport: null }),
      students: JSON.stringify({
        [participantId]: {
          participantName: "Report subject",
          pseudonym: "P01",
          analysis: null,
          indicators: null,
          engagement: null,
          violations: [],
          positions: [],
        },
      }),
    },
  );
  const response = await request(`/activities/${room.activityId}/report`, owner);
  expect(response.status).toBe(200);
  const body: unknown = await response.json();
  const settled = ReportStatusResponseSchema.parse(body);
  if (settled.status !== "partial" && settled.status !== "ready") throw new Error("expected settled report");
  expect(settled.status).toBe("partial");
  if (settled.report.role !== "teacher") throw new Error("expected teacher report");
  expect(settled.report.students[0]?.dispositions).toEqual([
    expect.objectContaining({
      id: mute.id,
      action: "mute",
      reason: "Recorded without transcript",
      expiresAt: mute.expiresAt,
      actorId: ownerId,
      userId: student.userId,
      userName: "Report subject",
      actorName: "林老師",
    }),
  ]);
  expect(JSON.stringify(body)).not.toContain("SECRET_TRANSCRIPT_PHRASE");
  const rows = await all<Record<string, unknown>>(env.DB, "SELECT * FROM violation_dispositions WHERE id = $id", {
    id: mute.id,
  });
  expect(rows).toHaveLength(1);
  expect(Object.keys(must(rows[0], "disposition row"))).not.toEqual(
    expect.arrayContaining(["text", "excerpt", "messages"]),
  );
});

it("reuses the admin user disable flow for global bans", async () => {
  const room = await classroomWithActivity(owner, "Global ban source", topicId);
  const student = await registerStudent(room.code, "Global target");
  const response = await request(`/admin/users/${student.userId}`, admin, "PATCH", { disabled: true });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ id: student.userId, disabled: true });
  const blocked = await request(`/activities/${room.activityId}`, student.cookie);
  expect(blocked.status).toBe(401);
  const login = await request("/auth/login", "", "POST", {
    email: student.email,
    password: "Pw7qx9Kz2Vt!mQe",
  });
  expect(login.status).toBe(403);
  expect(str(await login.json(), "code")).toBe("account_disabled");
  const audit = await one<{ action: string }>(
    env.DB,
    "SELECT action FROM admin_actions WHERE target = $target ORDER BY id DESC LIMIT 1",
    { target: `user:${student.userId}` },
  );
  expect(audit?.action).toBe("admin_user.disable");
});
