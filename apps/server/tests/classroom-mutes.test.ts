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
    password: "student-pass-1",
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
