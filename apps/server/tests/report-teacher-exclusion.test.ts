import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { all, one, run } from "@socrates/lib/d1";
import { loadActivityContext } from "@socrates/classroom/report-pipeline";
import type { ReportPipelineDeps } from "@socrates/classroom/report-pipeline";
import { createEndpoint } from "@socrates/gateway/endpoint/adapter";
import { retryReport } from "@socrates/classroom/report-launch";
import type { ReportWorkflowParams } from "@socrates/classroom/env";

const migrations = inject("d1Migrations");
const before045 = migrations.filter((migration) => migration.name < "045");
const migration045 = migrations.filter((migration) => migration.name.startsWith("045"));
const after045 = migrations.filter((migration) => migration.name >= "045");

const AT = "2026-12-02T00:00:00.000Z";
const TOPIC_ID = "t42";
const CLASSROOM_ID = "c42";
const TEACHER_ID = "u_t42";
const STUDENT_ID = "u_s42";
const ACTIVITY_ID = "a42_done";

beforeAll(async () => {
  expect(migration045).toHaveLength(1);
  await applyD1Migrations(env.DB, before045);
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ($id, $name, $email, 'x', 'zh', $at)`,
    { id: TEACHER_ID, name: "陳老師", email: "t42@example.com", at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO users (id, name, email, password_hash, lang, created_at)
     VALUES ($id, $name, $email, 'x', 'zh', $at)`,
    { id: STUDENT_ID, name: "李小華", email: "s42@example.com", at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO classrooms (id, name, teacher_id, join_code, created_at)
     VALUES ($id, $name, $teacher, 'code-42', $at)`,
    { id: CLASSROOM_ID, name: "歷史班", teacher: TEACHER_ID, at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO topics (id, owner_id, title, statement, prompts, created_at)
     VALUES ($id, NULL, '題目', '陳述', '["問"]', $at)`,
    { id: TOPIC_ID, at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activities (id, classroom_id, topic_id, created_at, finished_at)
     VALUES ($id, $cid, $tid, $at, $at)`,
    { id: ACTIVITY_ID, cid: CLASSROOM_ID, tid: TOPIC_ID, at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
     VALUES ($aid, $pid, $uid, 'member', $name, $at, $at)`,
    { aid: ACTIVITY_ID, pid: "p42_teacher", uid: TEACHER_ID, name: "陳老師", at: AT },
  );
  await run(
    env.DB,
    `INSERT INTO activity_participants (activity_id, id, user_id, kind, display_name, tos_accepted_at, joined_at)
     VALUES ($aid, $pid, $uid, 'member', $name, $at, $at)`,
    { aid: ACTIVITY_ID, pid: "p42_student", uid: STUDENT_ID, name: "李小華", at: AT },
  );
  await applyD1Migrations(env.DB, after045);
});

function pipelineDeps(): ReportPipelineDeps {
  const endpoint = createEndpoint({
    mode: "mock",
    keyedMembersOf: async () => [],
    keyOf: async () => null,
    recordKeyedUsage: async () => {},
    envSecretOf: () => undefined,
  });
  return { db: env.DB, drainProjection: async () => {}, endpoint, secret: "test-secret" };
}

function launchRecordingDeps(starts: number[]) {
  return {
    ...env,
    REPORT_WORKFLOW: {
      create: async ({ params }: { params: ReportWorkflowParams }) => {
        starts.push(params.episode);
      },
    },
  };
}

describe("finished-activity teacher exclusion in the report pipeline (#772)", () => {
  it("keeps the legacy teacher participant row on finished activities (history preserved)", async () => {
    const rows = await all<{ id: string }>(
      env.DB,
      "SELECT id FROM activity_participants WHERE activity_id = $aid ORDER BY id",
      { aid: ACTIVITY_ID },
    );
    expect(rows).toEqual([{ id: "p42_student" }, { id: "p42_teacher" }]);
  });

  it("report roster loads students only, excluding the residual teacher row", async () => {
    const ctx = await loadActivityContext(pipelineDeps(), ACTIVITY_ID);
    expect(ctx.participants).toEqual([{ id: "p42_student", display_name: "李小華" }]);
    expect(ctx.teacherId).toBe(TEACHER_ID);
  });

  it("retrying the failed report relaunches without touching the residual teacher row", async () => {
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, failure_code, created_at, updated_at)
       VALUES ($aid, 'failed', 1, 'generation_failed', $at, $at)`,
      { aid: ACTIVITY_ID, at: AT },
    );
    const starts: number[] = [];
    expect(await retryReport(launchRecordingDeps(starts), { activityId: ACTIVITY_ID })).toBe("started");
    expect(starts).toEqual([2]);

    const row = await one<{ status: string; run_episode: number; failure_code: string | null }>(
      env.DB,
      "SELECT status, run_episode, failure_code FROM reports WHERE activity_id = $aid",
      { aid: ACTIVITY_ID },
    );
    expect(row).toMatchObject({ status: "pending", run_episode: 2, failure_code: null });

    const participants = await all<{ id: string }>(
      env.DB,
      "SELECT id FROM activity_participants WHERE activity_id = $aid ORDER BY id",
      { aid: ACTIVITY_ID },
    );
    expect(participants).toEqual([{ id: "p42_student" }, { id: "p42_teacher" }]);
    expect(await all(env.DB, "PRAGMA foreign_key_check")).toEqual([]);
  });
});
