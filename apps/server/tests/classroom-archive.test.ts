import { env } from "cloudflare:workers";
import { applyD1Migrations, reset } from "cloudflare:test";
import { beforeEach, expect, inject, test } from "vitest";
import { call, cookieOf, createClassroom, rows, str, verifyUserEmail } from "./helpers";

const migrations = inject("d1Migrations");

beforeEach(async () => {
  await reset();
  await applyD1Migrations(env.DB, migrations);
});

async function signup(name: string): Promise<string> {
  const res = await call("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      email: `${crypto.randomUUID()}@socrates.tw`,
      password: "Pw7qx9Kz2Vt!mQe",
      tosAccepted: true,
    }),
  });
  expect(res.status).toBe(200);
  const body: unknown = await res.json();
  await verifyUserEmail(str(body, "id"));
  return cookieOf(res);
}

test("teacher archives an idle classroom, hiding it from list and blocking join codes and invites", async () => {
  const teacher = await signup("Teacher");
  const student = await signup("Student");
  const { classroomId, code } = await createClassroom(teacher, "Archive Class");

  const inviteRes = await call(`/api/classrooms/${classroomId}/invites`, {
    method: "POST",
    headers: { Cookie: teacher, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: "classroom" }),
  });
  expect(inviteRes.status).toBe(201);
  const invite: unknown = await inviteRes.json();
  const inviteToken = str(invite, "token");

  const topicRes = await call(`/api/classrooms/${classroomId}/topics`, {
    method: "POST",
    headers: { Cookie: teacher, "Content-Type": "application/json" },
    body: JSON.stringify({ title: "T", statement: "S", prompts: [], axes: [] }),
  });
  expect(topicRes.status).toBe(201);
  const topicId = str(await topicRes.json(), "id");

  const startRes = await call(`/api/classrooms/${classroomId}/activities`, {
    method: "POST",
    headers: { Cookie: teacher, "Content-Type": "application/json" },
    body: JSON.stringify({ topicId, mode: "live", reportAxes: "ai" }),
  });
  expect(startRes.status).toBe(201);
  const activityId = str(await startRes.json(), "activityId");

  const busyArchive = await call(`/api/classrooms/${classroomId}/archive`, {
    method: "POST",
    headers: { Cookie: teacher },
  });
  expect(busyArchive.status).toBe(409);

  const studentArchive = await call(`/api/classrooms/${classroomId}/archive`, {
    method: "POST",
    headers: { Cookie: student },
  });
  expect(studentArchive.status).toBe(403);

  await call(`/api/activities/${activityId}/finish`, {
    method: "POST",
    headers: { Cookie: teacher },
  });

  const archived = await call(`/api/classrooms/${classroomId}/archive`, {
    method: "POST",
    headers: { Cookie: teacher },
  });
  expect(archived.status).toBe(204);

  const listed = rows(await (await call("/api/classrooms", { headers: { Cookie: teacher } })).json());
  expect(listed.some((entry) => str(entry, "id") === classroomId)).toBe(false);

  const joinInfo = await call(`/api/join/${code}`);
  expect(joinInfo.status).toBe(404);

  const inviteInfo = await call(`/api/invites/${inviteToken}`);
  expect(inviteInfo.status).toBe(404);
});
