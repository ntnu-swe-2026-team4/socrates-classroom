import { env } from "cloudflare:workers";
import { applyD1Migrations, reset } from "cloudflare:test";
import { beforeEach, expect, inject, test } from "vitest";
import { seedFixture } from "../src/seed";
import { call, classroomWithActivity, cookieOf, must, registerStudent, str } from "./helpers";

async function loginExpecting(status: number, code: string | null, email: string): Promise<void> {
  const res = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo-demo" }),
  });
  expect(res.status).toBe(status);
  if (code !== null) expect(str(await res.json(), "code")).toBe(code);
  else expect(cookieOf(res)).not.toBe("");
}

const migrations = inject("d1Migrations");

beforeEach(reset);

async function fresh(): Promise<void> {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
}

async function login(email: string): Promise<string> {
  const res = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo-demo" }),
  });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

interface Snapshot {
  users: number;
  classrooms: number;
  members: number;
  activities: number;
  participants: number;
  reports: number;
  turnEvents: number;
}

async function snapshot(): Promise<Snapshot> {
  const row = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM classrooms) AS classrooms,
      (SELECT COUNT(*) FROM members) AS members,
      (SELECT COUNT(*) FROM activities) AS activities,
      (SELECT COUNT(*) FROM activity_participants) AS participants,
      (SELECT COUNT(*) FROM reports) AS reports,
      (SELECT COUNT(*) FROM chat_turn_events) AS turn_events`,
  ).first<{
    users: number;
    classrooms: number;
    members: number;
    activities: number;
    participants: number;
    reports: number;
    turn_events: number;
  }>();
  const value = must(row, "snapshot row");
  return {
    users: value.users,
    classrooms: value.classrooms,
    members: value.members,
    activities: value.activities,
    participants: value.participants,
    reports: value.reports,
    turnEvents: value.turn_events,
  };
}

async function simulateDemoUsage(): Promise<string> {
  const cookie = await login("student-a@socrates.tw");
  const activity = await call("/api/activities/a_fx_philosophy", { headers: { Cookie: cookie } });
  expect(activity.status).toBe(200);
  const participantId = str(await activity.json(), "participantId");
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO chat_turn_events (activity_id, participant_id, entry_id, event_version, kind, turn, role, text, occurred_at) VALUES ('a_fx_philosophy', ?, 1, 1, 'message', 1, 'user', '模擬對話', ?)",
    ).bind(participantId, Date.now()),
    env.DB.prepare(
      "UPDATE reports SET status = 'failed', failure_code = 'generation_failed', progress = 100, teacher_report = '{}', student_reports = '{}', updated_at = '2026-12-30T00:00:00.000Z' WHERE activity_id = 'a_fx_philosophy'",
    ),
    env.DB.prepare("UPDATE activities SET finished_at = '2026-12-30T00:00:00.000Z' WHERE id = 'a_fx_philosophy'"),
    env.DB.prepare(
      "UPDATE members SET name = '王小明改名' WHERE classroom_id = 'c_fx_philosophy' AND user_id = 'u_fx_student_a'",
    ),
  ]);
  return participantId;
}

test("re-seeding resets the demo classrooms to their initial state without touching other data", async () => {
  await fresh();
  const teacher = await login("demo@socrates.tw");
  const other = await classroomWithActivity(teacher, "常態班級");
  const student = await registerStudent(other.code, "真學生");
  const participantId = await simulateDemoUsage();
  const before = await snapshot();
  expect(before.participants).toBeGreaterThan(0);
  expect(before.reports).toBe(2);
  expect(before.turnEvents).toBe(1);

  await seedFixture(env.DB);

  const after = await snapshot();
  expect(after.users).toBe(before.users);
  expect(after.classrooms).toBe(before.classrooms);
  expect(after.members).toBe(before.members);
  expect(after.activities).toBe(before.activities);
  expect(after.participants).toBe(before.participants - 1);
  expect(after.reports).toBe(2);
  expect(after.turnEvents).toBe(0);

  const resetReport = await env.DB.prepare(
    "SELECT status, run_episode, failure_code, progress, teacher_report, student_reports FROM reports WHERE activity_id = 'a_fx_philosophy'",
  ).first<{
    status: string;
    run_episode: number;
    failure_code: string | null;
    progress: number;
    teacher_report: string | null;
    student_reports: string | null;
  }>();
  expect(resetReport).toEqual({
    status: "pending",
    run_episode: 2,
    failure_code: null,
    progress: 0,
    teacher_report: null,
    student_reports: null,
  });

  const activities = await env.DB.prepare("SELECT id, finished_at FROM activities ORDER BY id").all<{
    id: string;
    finished_at: string | null;
  }>();
  expect(activities.results).toEqual([
    { id: other.activityId, finished_at: null },
    { id: "a_fx_ethics", finished_at: null },
    { id: "a_fx_philosophy", finished_at: null },
  ]);

  const member = await env.DB.prepare(
    "SELECT name FROM members WHERE classroom_id = 'c_fx_philosophy' AND user_id = 'u_fx_student_a'",
  ).first<{ name: string }>();
  expect(member?.name).toBe("王小明");

  const otherActivity = await env.DB.prepare("SELECT id FROM activities WHERE id = ?")
    .bind(other.activityId)
    .first<{ id: string }>();
  expect(otherActivity?.id).toBe(other.activityId);
  const otherMember = await env.DB.prepare("SELECT user_id FROM members WHERE classroom_id = ? AND user_id = ?")
    .bind(other.classroomId, student.userId)
    .first<{ user_id: string }>();
  expect(otherMember?.user_id).toBe(student.userId);
  expect(participantId).not.toBe("");
});

test("re-seeding restores fixture accounts disabled before a dev seed", async () => {
  await fresh();
  await env.DB.prepare(
    "UPDATE users SET disabled_at = '2026-01-01T00:00:00.000Z' WHERE id IN ('u_fx_student_a', 'u_fx_student_b')",
  ).run();
  await loginExpecting(403, "account_disabled", "student-a@socrates.tw");
  await seedFixture(env.DB);
  await loginExpecting(200, null, "student-a@socrates.tw");
});

test("re-seeding outside dev parks the admin fixture", async () => {
  await fresh();
  const before = await env.DB.prepare("SELECT disabled_at FROM users WHERE id = 'u_fx_admin'").first<{
    disabled_at: string | null;
  }>();
  expect(before?.disabled_at).toBeNull();
  await seedFixture(env.DB, { production: true });
  const admin = await env.DB.prepare("SELECT disabled_at FROM users WHERE id = 'u_fx_admin'").first<{
    disabled_at: string | null;
  }>();
  expect(admin?.disabled_at).not.toBeNull();
  await loginExpecting(401, "unauthorized", "admin@socrates.tw");
  await loginExpecting(200, null, "student-a@socrates.tw");
});

test("re-seeding keeps demo join codes stable and recreates the active activity", async () => {
  await fresh();
  await env.DB.prepare("UPDATE classrooms SET join_code = 'drifted' WHERE id = 'c_fx_philosophy'").run();
  await env.DB.prepare("DELETE FROM activities WHERE id = 'a_fx_philosophy'").run();

  await seedFixture(env.DB);

  const classroom = await env.DB.prepare("SELECT join_code FROM classrooms WHERE id = 'c_fx_philosophy'").first<{
    join_code: string;
  }>();
  expect(classroom).toEqual({ join_code: "demo-phil" });
  const active = await env.DB.prepare(
    "SELECT id, finished_at FROM activities WHERE classroom_id = 'c_fx_philosophy' AND id = 'a_fx_philosophy'",
  ).first<{ id: string; finished_at: string | null }>();
  expect(active).toEqual({ id: "a_fx_philosophy", finished_at: null });
});
