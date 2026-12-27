import { ActivityLiveSchema } from "@socrates/contract";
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
    items: [{ id: student.userId, ban: { id, reason: input.reason } }],
  });
  expect(await (await request(self, student.cookie)).json()).toEqual({ expiresAt: null, banned: true });
  expect(await (await request(`/activities/${other.activityId}/self-mute`, student.cookie)).json()).toEqual({
    expiresAt: null,
  });
  expect((await request(`${otherPath}/${id}/revoke`, admin, "POST")).status).toBe(404);
  expect((await request(`${otherPath}?before=${id}`, admin)).status).toBe(422);
  const revoke = `${path}/${id}/revoke`;
  expect((await request(revoke, student.cookie, "POST")).status).toBe(403);
  const revoked = await (await request(revoke, admin, "POST")).json();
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
  const current = await next.json();
  expect(await (await request(path, owner)).json()).toEqual({ items: [current, revoked], nextCursor: null });
  expect(await (await request(`${path}?before=${str(current, "id")}`, owner)).json()).toEqual({
    items: [revoked],
    nextCursor: null,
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
  const active = await second.json();
  const lift = `${path}/${str(active, "id")}/revoke`;
  for (let i = 1; i < 15; i++) {
    expect((await request(revoke, manager, "POST")).status).toBe(200);
  }
  const blockedRevoke = await request(lift, manager, "POST");
  expect(blockedRevoke.status).toBe(429);
  expect(await blockedRevoke.json()).toMatchObject({ code: "rate_limited" });
  expect(await (await request(path, manager)).json()).toMatchObject({ items: expect.arrayContaining([active]) });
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
  const record = await revoked.json();
  expect(record).toMatchObject({ id: muteId, status: "revoked", revokedAt: expect.any(String) });
  expect(await (await request(revoke, owner, "POST")).json()).toEqual(record);
  expect(await (await request(path, owner)).json()).toMatchObject({ items: [record] });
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
    items: [{ id: guestId, muteId: id, expiresAt, reason: input.reason }],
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
