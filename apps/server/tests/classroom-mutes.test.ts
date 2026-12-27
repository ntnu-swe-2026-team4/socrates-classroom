import { ActivityLiveSchema, ClassroomBanSchema, ClassroomMuteSchema } from "@socrates/contract";
import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, expect, inject, it } from "vitest";
import { run } from "@socrates/lib";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  joinGuest,
  participantIdOf,
  registerStudent,
  str,
  systemTopicId,
  verifyUserEmail,
} from "./helpers";

function request(path: string, cookie: string, method = "GET", body?: object) {
  return call(`/api${path}`, {
    method,
    headers: { Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
}

let owner: string;
let ownerId: string;
let admin: string;

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
  await seedFixture(env.DB);
  const login = await request("/auth/login", "", "POST", { email: "demo@socrates.tw", password: "demo-demo" });
  expect(login.status).toBe(200);
  owner = cookieOf(login);
  ownerId = str(await login.json(), "id");
  const adminLogin = await request("/auth/login", "", "POST", { email: "admin@socrates.tw", password: "demo-demo" });
  expect(adminLogin.status).toBe(200);
  admin = cookieOf(adminLogin);
});

it("#572 keeps bans scoped to one classroom with one active decision and a private, reversible history", async () => {
  const topic = await systemTopicId(owner);
  const room = await classroomWithActivity(owner, "Moderated classroom", topic);
  const other = await classroomWithActivity(owner, "Other classroom", topic);
  const student = await registerStudent(room.code, "Classroom reader");
  const path = `/classrooms/${room.classroomId}/bans`;
  const otherPath = `/classrooms/${other.classroomId}/bans`;
  const self = `/activities/${room.activityId}/self-mute`;
  const input = { userId: student.userId, reason: "Repeated disruption" };
  expect((await request(path, student.cookie)).status).toBe(403);
  expect((await request(path, student.cookie, "POST", input)).status).toBe(403);
  expect((await request(path, owner, "POST", { ...input, reason: "  " })).status).toBe(422);
  expect((await request(path, admin, "POST", { ...input, userId: ownerId })).status).toBe(404);
  expect((await request(otherPath, owner, "POST", input)).status).toBe(404);
  const attempts = await Promise.all([request(path, owner, "POST", input), request(path, owner, "POST", input)]);
  expect(attempts.map((response) => response.status).sort((a, b) => a - b)).toEqual([201, 409]);
  const created = attempts.find((response) => response.status === 201);
  if (!created) throw new Error("Expected one classroom ban");
  const record = await created.json();
  expect(record).toMatchObject({
    ...input,
    classroomId: room.classroomId,
    createdBy: ownerId,
    createdAt: expect.any(String),
    status: "active",
    revokedAt: null,
    revokedBy: null,
  });
  const id = str(record, "id");
  const targets = `/classrooms/${room.classroomId}/mute-targets`;
  expect(await (await request(targets, owner)).json()).toMatchObject({
    classroomName: "Moderated classroom",
    items: [{ id: student.userId, name: "Classroom reader", ban: { id, reason: input.reason } }],
  });
  expect(await (await request(self, student.cookie)).json()).toEqual({ expiresAt: null, banned: true });
  expect(await (await request(`/activities/${other.activityId}/self-mute`, student.cookie)).json()).toEqual({
    expiresAt: null,
  });
  expect((await request(`${otherPath}/${id}/revoke`, admin, "POST")).status).toBe(404);
  expect((await request(`${otherPath}?before=${id}`, admin)).status).toBe(422);
  const revoke = `${path}/${id}/revoke`;
  expect((await request(revoke, student.cookie, "POST")).status).toBe(403);
  const revoked = ClassroomBanSchema.parse(await (await request(revoke, admin, "POST")).json());
  expect(revoked).toMatchObject({
    id,
    status: "revoked",
    revokedAt: expect.any(String),
    revokedBy: expect.any(String),
  });
  expect(await (await request(revoke, owner, "POST")).json()).toEqual(revoked);
  expect(await (await request(self, student.cookie)).json()).toEqual({ expiresAt: null });
  const next = await request(path, admin, "POST", input);
  expect(next.status).toBe(201);
  const current = ClassroomBanSchema.parse(await next.json());
  const former = { ...revoked, userName: "Classroom reader", createdByName: "林老師", revokedByName: "系統管理員" };
  expect(await (await request(path, owner)).json()).toEqual({
    items: [{ ...current, userName: "Classroom reader", createdByName: "系統管理員", revokedByName: null }, former],
    nextCursor: null,
  });
  expect(await (await request(`${path}?before=${str(current, "id")}`, owner)).json()).toEqual({
    items: [former],
    nextCursor: null,
  });
});

it("#572 resolves an individual moderation report only for the activity's teacher and a finished live participant", async () => {
  const room = await classroomWithActivity(owner, "Report scope");
  const student = await registerStudent(room.code, "Participant");
  const participant = await participantIdOf(room.activityId, student.cookie);
  const guest = await joinGuest(room.code, "No account");
  const other = await classroomWithActivity(owner, "Other activity");
  const outside = await joinGuest(other.code, "No account");
  const path = (id: string) => `/activities/${room.activityId}/participants/${id}/moderation`;
  expect((await request(path(participant), "")).status).toBe(401);
  for (const cookie of [student.cookie, admin]) expect((await request(path(participant), cookie)).status).toBe(403);
  expect(await (await request(path(participant), owner)).json()).toEqual({ kind: "unavailable" });
  await run(env.DB, "UPDATE activities SET finished_at = $end WHERE id = $aid", {
    aid: room.activityId,
    end: "2099-02-01T09:00:00.000Z",
  });
  expect(await (await request(path(guest.participantId), owner)).json()).toEqual({ kind: "no_account" });
  expect(await (await request(path(outside.participantId), owner)).json()).toEqual({ kind: "unavailable" });
  expect(await (await request(path(participant), owner)).json()).toEqual({
    kind: "records",
    bans: { items: [], nextCursor: null },
    mutes: { items: [], nextCursor: null },
  });
  await run(env.DB, "UPDATE activities SET mode = 'test' WHERE id = $aid", { aid: room.activityId });
  expect(await (await request(path(participant), owner)).json()).toEqual({ kind: "unavailable" });
});

it("#572 scopes both report cursors before paging by participant, classroom and half-open activity time", async () => {
  const room = await classroomWithActivity(owner, "Earlier activity");
  const other = await classroomWithActivity(owner, "Another classroom");
  const student = await registerStudent(room.code, "Member alias");
  const participant = await participantIdOf(room.activityId, student.cookie);
  const path = `/activities/${room.activityId}/participants/${participant}/moderation`;
  const start = "2025-02-01T09:00:00.000Z";
  const end = "2025-02-01T10:00:00.000Z";
  const early = "2025-02-01T08:30:00.000Z";
  const middle = "2025-02-01T09:30:00.000Z";
  const late = "2025-02-01T11:00:00.000Z";
  const uid = student.userId;
  const cid = room.classroomId;
  await run(env.DB, "UPDATE activities SET created_at = $start, finished_at = $end WHERE id = $aid", {
    start,
    end,
    aid: room.activityId,
  });
  await run(env.DB, "UPDATE users SET name = 'Shared account name' WHERE id = $uid", { uid });
  await run(
    env.DB,
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i < 101)
     INSERT INTO classroom_bans (id, classroom_id, user_id, created_by, reason, created_at, revoked_at, revoked_by)
     SELECT printf('ban-%03d',i), $cid, $uid, $ownerId, 'Repeated', $early, $middle, $ownerId FROM n`,
    { cid, uid, ownerId, early, middle },
  );
  await run(
    env.DB,
    `INSERT INTO classroom_bans (id, classroom_id, user_id, created_by, reason, created_at, revoked_at, revoked_by) VALUES
      ('wrong-room', $other, $uid, $ownerId, 'Another class', $middle, NULL, NULL),
      ('wrong-user', $cid, 'different', $ownerId, 'Another student', $middle, NULL, NULL),
      ('lifted', $cid, $uid, $ownerId, 'Lifted at start', $early, $start, $ownerId),
      ('late', $cid, $uid, $ownerId, 'Created at end', $end, NULL, NULL),
      ('instant', $cid, $uid, $ownerId, 'Zero length', $middle, $middle, $ownerId)`,
    { cid, uid, ownerId, early, middle, start, end, other: other.classroomId },
  );
  await run(
    env.DB,
    `INSERT INTO classroom_mutes (id, classroom_id, user_id, created_by, reason, created_at, expires_at, revoked_at, revoked_by) VALUES
      ('during', $cid, $uid, $ownerId, 'Overlaps', $early, $middle, NULL, NULL),
      ('unrelated', $cid, 'different', $ownerId, 'Other member', $start, $late, NULL, NULL),
      ('revoked', $cid, $uid, $ownerId, 'Lifted at start', $early, $late, $start, $ownerId),
      ('expired', $cid, $uid, $ownerId, 'Expired at start', $early, $start, NULL, NULL),
      ('after', $cid, $uid, $ownerId, 'Started at end', $end, $late, NULL, NULL)`,
    { cid, uid, ownerId, early, middle, start, end, late },
  );
  const names = { userName: "Member alias", createdByName: "林老師" };
  const first = await (await request(path, owner)).json();
  expect(first).toMatchObject({
    kind: "records",
    bans: {
      nextCursor: "ban-002",
      items: Array.from({ length: 100 }, (_, i) => ({
        id: `ban-${String(101 - i).padStart(3, "0")}`,
        ...names,
        revokedByName: "林老師",
      })),
    },
    mutes: { nextCursor: null, items: [{ id: "during", ...names, revokedByName: null }] },
  });
  expect(await (await request(`${path}?beforeBan=ban-002`, owner)).json()).toMatchObject({
    kind: "records",
    bans: { items: [{ id: "ban-001" }], nextCursor: null },
    mutes: { items: [], nextCursor: null },
  });
  expect(await (await request(`${path}?beforeMute=during`, owner)).json()).toEqual({
    kind: "records",
    bans: { items: [], nextCursor: null },
    mutes: { items: [], nextCursor: null },
  });
  for (const cursor of [
    "beforeBan=wrong-room",
    "beforeBan=wrong-user",
    "beforeBan=late",
    "beforeMute=unrelated",
    "beforeMute=revoked",
  ]) {
    expect((await request(`${path}?${cursor}`, owner)).status).toBe(422);
  }
});

it("#572 keeps missing accounts visible without falling back to identifiers or exposing other profile data", async () => {
  const room = await classroomWithActivity(owner, "Past accounts");
  const id = room.classroomId;
  const base = `/classrooms/${id}`;
  const at = "2025-02-01T09:00:00.000Z";
  await run(
    env.DB,
    `INSERT INTO classroom_bans (id, classroom_id, user_id, created_by, reason, created_at)
     VALUES ('old-ban', $id, 'former-member', 'former-admin', 'Earlier decision', $at)`,
    { id, at },
  );
  expect(await (await request(`${base}/mute-targets`, admin)).json()).toEqual({
    classroomName: "Past accounts",
    items: [
      {
        id: "former-member",
        name: null,
        muteId: null,
        reason: null,
        expiresAt: null,
        ban: { id: "old-ban", reason: "Earlier decision" },
      },
    ],
  });
  expect(await (await request(`${base}/bans`, owner)).json()).toMatchObject({
    items: [{ id: "old-ban", userName: null, createdByName: null, revokedByName: null }],
  });
});

it("#572 limits ban creation and revocation separately per manager without blocking reads or other managers", async () => {
  const signup = await request("/auth/signup", "", "POST", {
    email: `${crypto.randomUUID()}@socrates.tw`,
    password: "Pw7qx9Kz2Vt!mQe",
    name: "Manager",
    tosAccepted: true,
  });
  expect(signup.status).toBe(200);
  await verifyUserEmail(str(await signup.json(), "id"));
  const manager = cookieOf(signup);
  const room = await classroomWithActivity(manager, "Ban limits");
  const student = await registerStudent(room.code, "Member");
  const path = `/classrooms/${room.classroomId}/bans`;
  const input = { userId: student.userId, reason: "Repeated disruption" };
  const first = await request(path, manager, "POST", input);
  expect(first.status).toBe(201);
  const revoke = `${path}/${str(await first.json(), "id")}/revoke`;
  for (let i = 1; i < 15; i++) {
    expect((await request(path, manager, "POST", input)).status).toBe(409);
  }
  expect((await request(revoke, manager, "POST")).status).toBe(200);
  const blockedCreate = await request(path, manager, "POST", input);
  expect(blockedCreate.status).toBe(429);
  expect(await blockedCreate.json()).toMatchObject({ code: "rate_limited" });
  const other = await classroomWithActivity(manager, "Another class");
  const target = await registerStudent(other.code, "Other member");
  const otherInput = { ...input, userId: target.userId };
  expect((await request(`/classrooms/${other.classroomId}/bans`, manager, "POST", otherInput)).status).toBe(429);
  const second = await request(path, admin, "POST", input);
  expect(second.status).toBe(201);
  const active = ClassroomBanSchema.parse(await second.json());
  const lift = `${path}/${str(active, "id")}/revoke`;
  for (let i = 1; i < 15; i++) {
    expect((await request(revoke, manager, "POST")).status).toBe(200);
  }
  const blockedRevoke = await request(lift, manager, "POST");
  expect(blockedRevoke.status).toBe(429);
  expect(await blockedRevoke.json()).toMatchObject({ code: "rate_limited" });
  expect(await (await request(path, manager)).json()).toMatchObject({
    items: expect.arrayContaining([
      { ...active, userName: "Member", createdByName: "系統管理員", revokedByName: null },
    ]),
  });
  expect((await request(lift, admin, "POST")).status).toBe(200);
});

it("#572 resumes an unexpired mute after a classroom ban is lifted", async () => {
  const room = await classroomWithActivity(owner, "Overlapping restrictions", await systemTopicId(owner));
  const student = await registerStudent(room.code, "Restricted member");
  const input = { userId: student.userId, reason: "Repeated interruptions" };
  const expiresAt = new Date(Date.now() + 600_000).toISOString();
  const base = `/classrooms/${room.classroomId}`;
  const self = `/activities/${room.activityId}/self-mute`;
  expect((await request(`${base}/mutes`, owner, "POST", { ...input, expiresAt })).status).toBe(201);
  const ban = await request(`${base}/bans`, owner, "POST", input);
  expect(ban.status).toBe(201);
  expect(await (await request(self, student.cookie)).json()).toEqual({ expiresAt: null, banned: true });
  const id = str(await ban.json(), "id");
  expect((await request(`${base}/bans/${id}/revoke`, owner, "POST")).status).toBe(200);
  expect(await (await request(self, student.cookie)).json()).toEqual({ expiresAt });
});

it("reserves mute management for the teacher and preserves revoked history", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Mute management", await systemTopicId(owner));
  const student = await registerStudent(code, "Mute target");
  const path = `/classrooms/${classroomId}/mutes`;
  const input = {
    userId: student.userId,
    reason: "Repeated interruptions",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  };

  expect((await request(path, student.cookie, "POST", input)).status).toBe(403);
  const otherTeacher = await request("/auth/login", "", "POST", { email: "chen@socrates.tw", password: "demo-demo" });
  expect(otherTeacher.status).toBe(200);
  expect((await request(path, cookieOf(otherTeacher), "POST", input)).status).toBe(403);
  expect((await request(path, admin, "POST", { ...input, userId: ownerId })).status).toBe(404);
  expect((await request(path, owner, "POST", { ...input, expiresAt: "2020-01-01T00:00:00Z" })).status).toBe(422);
  const attempts = await Promise.all([request(path, owner, "POST", input), request(path, owner, "POST", input)]);
  expect(attempts.map(({ status }) => status).sort((a, b) => a - b)).toEqual([201, 409]);
  const created = attempts.find(({ status }) => status === 201);
  if (!created) throw new Error("Expected a created mute");
  expect(created.status).toBe(201);
  const mute = await created.json();
  const muteId = str(mute, "id");
  expect(mute).toMatchObject({ ...input, classroomId, status: "active", revokedAt: null });

  const revoke = `${path}/${muteId}/revoke`;
  const revoked = await request(revoke, admin, "POST");
  expect(revoked.status).toBe(200);
  const record = ClassroomMuteSchema.parse(await revoked.json());
  expect(record).toMatchObject({ id: muteId, status: "revoked", revokedAt: expect.any(String) });
  expect(await (await request(revoke, owner, "POST")).json()).toEqual(record);
  expect(await (await request(path, admin)).json()).toEqual({
    items: [{ ...record, userName: "Mute target", createdByName: "林老師", revokedByName: "系統管理員" }],
    nextCursor: null,
  });
});

it("mutes a signed-in guest in the selected classroom and clears the restriction at expiry", async () => {
  const topicId = await systemTopicId(owner);
  const room = await classroomWithActivity(owner, "Guest's classroom", topicId);
  const otherRoom = await classroomWithActivity(owner, "Different classroom", topicId);
  const guestSignup = await request("/auth/signup", "", "POST", {
    email: `${crypto.randomUUID()}@socrates.tw`,
    password: "Pw7qx9Kz2Vt!mQe",
    name: "Guest speaker",
    tosAccepted: true,
  });
  expect(guestSignup.status).toBe(200);
  const guest = cookieOf(guestSignup);
  const guestId = str(await guestSignup.json(), "id");
  await verifyUserEmail(guestId);

  for (const activity of [room, otherRoom]) {
    const invite = await request(`/classrooms/${activity.classroomId}/invites`, owner, "POST", {
      scope: "activity_guest",
      activityId: activity.activityId,
    });
    expect(invite.status).toBe(201);
    const token = str(await invite.json(), "token");
    const join = await request(`/classroom-invites/${token}/join`, guest, "POST", { tosAccepted: true });
    expect(join.status).toBe(200);
    expect(await join.json()).toMatchObject({ kind: "guest" });
  }

  const anonymous = await joinGuest(room.code, "Anonymous guest");
  const live = await request(`/activities/${room.activityId}/live`, owner);
  expect(live.status).toBe(200);
  const snapshot = ActivityLiveSchema.parse(await live.json());
  expect(snapshot.students.find((student) => student.name === "Guest speaker")).toMatchObject({
    id: expect.stringMatching(/^p_/),
    muteUserId: guestId,
  });
  expect(snapshot.students.find((student) => student.id === anonymous.participantId)).not.toHaveProperty("muteUserId");

  const path = `/classrooms/${room.classroomId}/mutes`;
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  const input = { userId: guestId, reason: "Repeated interruptions", expiresAt };
  const created = await request(path, admin, "POST", input);
  expect(created.status).toBe(201);
  const id = str(await created.json(), "id");
  const self = `/activities/${room.activityId}/self-mute`;
  expect(await (await request(self, guest)).json()).toEqual({ expiresAt });
  const targetPath = `/classrooms/${room.classroomId}/mute-targets`;
  expect((await request(targetPath, guest)).status).toBe(403);
  expect(await (await request(targetPath, owner)).json()).toMatchObject({
    classroomName: "Guest's classroom",
    items: [{ id: guestId, name: "Guest speaker", muteId: id, expiresAt, reason: input.reason }],
  });
  expect((await request(`/activities/${room.activityId}`, guest)).status).toBe(200);
  expect(await (await request(`/activities/${otherRoom.activityId}/self-mute`, guest)).json()).toEqual({
    expiresAt: null,
  });

  await run(env.DB, "UPDATE classroom_mutes SET created_at = $start, expires_at = $end WHERE id = $id", {
    id,
    start: "2020-01-01T00:00:00.000Z",
    end: "2020-01-02T00:00:00.000Z",
  });
  expect(await (await request(self, guest)).json()).toEqual({ expiresAt: null });
  expect(await (await request(path, owner)).json()).toMatchObject({
    items: [{ id, status: "expired", revokedAt: null, revokedBy: null }],
  });
  const second = await request(path, admin, "POST", input);
  expect(second.status).toBe(201);
  const secondId = str(await second.json(), "id");
  const revoked = await request(`${path}/${secondId}/revoke`, owner, "POST");
  expect(revoked.status).toBe(200);
  expect(await revoked.json()).toMatchObject({ status: "revoked", revokedBy: ownerId });
});

it("leaves no moderation record after a failed D1 write and allows a retry", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Mute write failure", await systemTopicId(owner));
  const student = await registerStudent(code, "Mute retry target");
  const path = `/classrooms/${classroomId}/mutes`;
  const input = {
    userId: student.userId,
    reason: "Retry after a write failure",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  };
  await run(
    env.DB,
    `CREATE TRIGGER reject_mute_insert BEFORE INSERT ON classroom_mutes
    BEGIN SELECT RAISE(ABORT, 'test write failure'); END`,
  );
  try {
    expect((await request(path, owner, "POST", input)).status).toBe(500);
    expect(await (await request(path, owner)).json()).toEqual({ items: [], nextCursor: null });
  } finally {
    await run(env.DB, "DROP TRIGGER reject_mute_insert");
  }
  expect((await request(path, owner, "POST", input)).status).toBe(201);
});
