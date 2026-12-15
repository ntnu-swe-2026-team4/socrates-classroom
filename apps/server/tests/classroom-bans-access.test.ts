import { ensureParticipant } from "@socrates/classroom/services/members";
import { one, run } from "@socrates/lib/d1";
import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, expect, inject, it } from "vitest";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  participantIdOf,
  registerStudent,
  startActivity,
  str,
  systemTopicId,
} from "./helpers";

let owner: string;
let topicId: string;

function request(path: string, cookie: string, method = "GET", body?: object) {
  const headers = new Headers({ Cookie: cookie });
  if (body) headers.set("Content-Type", "application/json");
  return call(`/api${path}`, { method, headers, body: body && JSON.stringify(body) });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, inject("d1Migrations"));
  await seedFixture(env.DB);
  const login = await request("/auth/login", "", "POST", { email: "demo@socrates.tw", password: "demo-demo" });
  expect(login.status).toBe(200);
  owner = cookieOf(login);
  topicId = await systemTopicId(owner);
});

async function ban(classroomId: string, userId: string) {
  const path = `/classrooms/${classroomId}/bans`;
  const response = await request(path, owner, "POST", { userId, reason: "Classroom moderation" });
  expect(response.status).toBe(201);
  return `${path}/${str(await response.json(), "id")}/revoke`;
}

async function expectBanned(response: Response) {
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ code: "classroom_banned" });
}

it("#572 blocks new classroom discussion and replies while preserving existing content", async () => {
  const { classroomId, code, activityId } = await classroomWithActivity(owner, "Read only", topicId);
  const { cookie, userId } = await registerStudent(code, "Reader");
  const posts = `/classrooms/${classroomId}/posts`;
  const participant = await participantIdOf(activityId, cookie);
  const first = await request(posts, cookie, "POST", { body: "Before moderation" });
  expect(first.status).toBe(201);
  const postId = str(await first.json(), "id");
  const replies = `${posts}/${postId}/replies`;
  const revoke = await ban(classroomId, userId);
  await expectBanned(await request(posts, cookie, "POST", { body: "New post", requestKey: crypto.randomUUID() }));
  await expectBanned(await request(replies, cookie, "POST", { body: "New reply" }));
  await expectBanned(await request(`${posts}/${postId}`, cookie, "DELETE"));
  expect(await (await request(posts, cookie)).json()).toMatchObject({ items: [{ id: postId }] });
  expect(await (await request(replies, cookie)).json()).toMatchObject({ items: [] });
  expect(await participantIdOf(activityId, cookie)).toBe(participant);
  expect((await request(replies, owner, "POST", { body: "Teacher reply" })).status).toBe(201);
  expect((await request(revoke, owner, "POST")).status).toBe(200);
  expect((await request(replies, cookie, "POST", { body: "After moderation" })).status).toBe(201);
});

it("#572 does not lift a classroom ban when the student leaves voluntarily", async () => {
  const { classroomId, code } = await classroomWithActivity(owner, "Voluntary exit", topicId);
  const { cookie, userId } = await registerStudent(code, "Leaving student");
  const revoke = await ban(classroomId, userId);
  const members = `/classrooms/${classroomId}/members`;
  expect((await request(`${members}/${userId}`, cookie, "DELETE")).status).toBe(204);
  expect((await request(members, cookie)).status).toBe(403);
  const join = () => request("/join", cookie, "POST", { code, tosAccepted: true });
  await expectBanned(await join());
  expect((await request(revoke, owner, "POST")).status).toBe(200);
  expect((await join()).status).toBe(200);
});

it("#572 rejects code and invite re-entry in the banned classroom only, even after membership removal", async () => {
  const { classroomId, code, activityId } = await classroomWithActivity(owner, "Restricted", topicId);
  const other = await classroomWithActivity(owner, "Other classroom", topicId);
  const { cookie, userId } = await registerStudent(code, "Returning student");
  const revoke = await ban(classroomId, userId);
  const accept = { tosAccepted: true };
  const join = () => request("/join", cookie, "POST", { code, ...accept });
  await expectBanned(await join());
  const member = `/classrooms/${classroomId}/members/${userId}`;
  expect((await request(member, owner, "DELETE")).status).toBe(204);
  await expectBanned(await join());
  const old = await request(`/activities/${activityId}/invites`, owner, "POST");
  expect(old.status).toBe(200);
  await expectBanned(await request(`/invites/${str(await old.json(), "token")}/join`, cookie, "POST", accept));
  for (const scope of ["classroom", "classroom_activity", "activity_guest"]) {
    const input = scope === "classroom" ? { scope } : { scope, activityId };
    const invite = await request(`/classrooms/${classroomId}/invites`, owner, "POST", input);
    expect(invite.status).toBe(201);
    const token = str(await invite.json(), "token");
    await expectBanned(await request(`/classroom-invites/${token}/join`, cookie, "POST", accept));
  }
  expect(
    await one(env.DB, "SELECT 1 FROM members WHERE classroom_id = $cid AND user_id = $uid", {
      cid: classroomId,
      uid: userId,
    }),
  ).toBeNull();
  expect((await request("/join", cookie, "POST", { code: other.code, ...accept })).status).toBe(200);
  expect((await request(revoke, owner, "POST")).status).toBe(200);
  expect((await join()).status).toBe(200);
});

it("#572 keeps personal reports and finished activity history without joining a new activity on read", async () => {
  const { classroomId, code, activityId } = await classroomWithActivity(owner, "Archive", topicId);
  const { cookie, userId } = await registerStudent(code, "Report subject");
  const participantId = await participantIdOf(activityId, cookie);
  const at = new Date().toISOString();
  await run(env.DB, "UPDATE activities SET finished_at = $at WHERE id = $id", { at, id: activityId });
  await run(
    env.DB,
    "INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at) VALUES ($id, 'partial', $teacher, $reports, $at, $at)",
    {
      id: activityId,
      at,
      teacher: JSON.stringify({ topicTitle: "Topic", classReport: null }),
      reports: JSON.stringify({
        [participantId]: {
          participantName: "Report subject",
          pseudonym: "P01",
          analysis: null,
          violations: [],
          positions: [],
        },
      }),
    },
  );
  const revoke = await ban(classroomId, userId);
  const next = await startActivity(owner, classroomId, topicId);
  expect(await participantIdOf(activityId, cookie)).toBe(participantId);
  expect(await (await request("/me/reports", cookie)).json()).toMatchObject({ items: [{ activityId }] });
  expect(await (await request(`/activities/${activityId}/report`, cookie)).json()).toMatchObject({
    status: "ready",
    report: { role: "student", participantName: "Report subject" },
  });
  await expectBanned(await request(`/activities/${next.activityId}`, cookie));
  await expect(
    ensureParticipant(env.DB, next.activityId, { id: userId, name: "Report subject" }, at),
  ).rejects.toMatchObject({ code: "classroom_banned" });
  expect(
    await one(env.DB, "SELECT 1 FROM activity_participants WHERE activity_id = $aid AND user_id = $uid", {
      aid: next.activityId,
      uid: userId,
    }),
  ).toBeNull();
  expect((await request(revoke, owner, "POST")).status).toBe(200);
  expect(await participantIdOf(next.activityId, cookie)).toMatch(/^p_/);
});
