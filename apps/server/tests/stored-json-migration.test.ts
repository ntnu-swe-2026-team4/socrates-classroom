import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { z } from "zod";
import { ActivityLiveSchema, StudentReportSchema, TeacherReportSchema } from "@socrates/contract";
import { one, run } from "@socrates/lib/d1";
import { seedFixture } from "../src/seed";
import { call, classroomWithActivity, cookieOf, participantIdOf, registerStudent, str } from "./helpers";

const migrations = inject("d1Migrations");
const backfill = migrations.filter((migration) => migration.name.startsWith("031"));
const before031 = migrations.filter((migration) => !migration.name.startsWith("031"));

// applyD1Migrations records each migration once and skips re-application,
// which would make this file's idempotency and re-run assertions vacuous —
// execute the migration's statements directly instead.
async function runBackfill(): Promise<void> {
  for (const query of backfill[0]?.queries ?? []) {
    await run(env.DB, query);
  }
}

let teacherCookie: string;
let adminCookie: string;

async function login(email: string, password: string): Promise<string> {
  const res = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status).toBe(200);
  return cookieOf(res);
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, before031);
  await seedFixture(env.DB);
  teacherCookie = await login("demo@socrates.tw", "demo-demo");
  adminCookie = await login("admin@socrates.tw", "demo-demo");
});

describe("migration 031: versioned stored-JSON backfill (#637)", () => {
  it("wraps legacy bare JSON rows in { v: 1, data } and the API reads them back", async () => {
    const created = await classroomWithActivity(teacherCookie, "回填班");
    const student = await registerStudent(created.code, "回填生");
    const participantId = await participantIdOf(created.activityId, student.cookie);

    // Pre-populate legacy pre-envelope rows exactly as pre-031 writers left them.
    const at = new Date().toISOString();
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', $teacher, $students, $at, $at)`,
      {
        id: created.activityId,
        at,
        teacher: JSON.stringify({ topicTitle: "回填題", classReport: null }),
        students: JSON.stringify({
          [participantId]: { pseudonym: "學生1", analysis: null, violations: [], positions: [] },
        }),
      },
    );
    await run(
      env.DB,
      `INSERT INTO activity_live_progress (activity_id, participant_id, last_entry_id, rounds, last_active_at, flags)
       VALUES ($aid, $pid, 0, 2, $now, $flags)`,
      {
        aid: created.activityId,
        pid: participantId,
        now: Date.now(),
        flags: JSON.stringify([{ id: "f1", type: "math" }]),
      },
    );
    await run(
      env.DB,
      `INSERT INTO admin_actions (actor_id, action, target, before_json, after_json)
       VALUES ('u_fx_lin', 'backfill.probe', $target, $before, $after)`,
      {
        target: created.activityId,
        before: JSON.stringify({ status: "before" }),
        after: JSON.stringify({ status: "after", models: ["m1"] }),
      },
    );

    const enveloped = async (column: string, table: string, where: string, params: Record<string, unknown>) =>
      one<{ enveloped: number }>(
        env.DB,
        `SELECT json_type(json_extract(${column}, '$.v')) IS NOT NULL AS enveloped FROM ${table} WHERE ${where}`,
        params,
      );

    expect(await enveloped("teacher_report", "reports", "activity_id = $id", { id: created.activityId })).toEqual({
      enveloped: 0,
    });
    expect(await enveloped("flags", "activity_live_progress", "activity_id = $id", { id: created.activityId })).toEqual(
      {
        enveloped: 0,
      },
    );
    expect(await enveloped("after_json", "admin_actions", "action = 'backfill.probe'", {})).toEqual({ enveloped: 0 });

    // Run the backfill twice: the second pass must be a no-op (idempotent).
    await runBackfill();
    await runBackfill();

    const row = await one<{ teacher_report: string; student_reports: string }>(
      env.DB,
      "SELECT teacher_report, student_reports FROM reports WHERE activity_id = $id",
      { id: created.activityId },
    );
    expect(JSON.parse(String(row?.teacher_report))).toEqual({
      v: 1,
      data: { topicTitle: "回填題", classReport: null },
    });
    const students = z.record(z.string(), z.unknown()).parse(JSON.parse(String(row?.student_reports)));
    expect(students.v).toBe(1);
    const entries = z.record(z.string(), z.unknown()).parse(students.data);
    expect(entries[participantId]).toMatchObject({ pseudonym: "學生1", analysis: null });
    const flags = await one<{ flags: string }>(
      env.DB,
      "SELECT flags FROM activity_live_progress WHERE activity_id = $id",
      { id: created.activityId },
    );
    expect(JSON.parse(String(flags?.flags))).toEqual({ v: 1, data: [{ id: "f1", type: "math" }] });
    const action = await one<{ before_json: string; after_json: string }>(
      env.DB,
      "SELECT before_json, after_json FROM admin_actions WHERE action = 'backfill.probe'",
      {},
    );
    expect(JSON.parse(String(action?.before_json))).toEqual({ v: 1, data: { status: "before" } });
    expect(JSON.parse(String(action?.after_json))).toEqual({ v: 1, data: { status: "after", models: ["m1"] } });

    // GET /activities/:id/report (teacher view) reads the enveloped teacher report.
    const teacherReport = await call(`/api/activities/${created.activityId}/report`, {
      headers: { Cookie: teacherCookie },
    });
    expect(teacherReport.status).toBe(200);
    const teacherBody = TeacherReportSchema.parse(await teacherReport.json());
    expect(teacherBody.students).toHaveLength(1);
    expect(teacherBody.students[0]?.pseudonym).toBe("學生1");

    // Same route as the student: legacy entry upcasts with canonical defaults.
    const ownReport = await call(`/api/activities/${created.activityId}/report`, {
      headers: { Cookie: student.cookie },
    });
    expect(ownReport.status).toBe(200);
    const own = StudentReportSchema.parse(await ownReport.json());
    expect(own.pseudonym).toBe("學生1");
    expect(own.participantName).toBe("學生1");
    expect(own.indicators).toBeNull();
    expect(own.positions).toEqual([]);

    // GET /me/reports finds the backfilled row through the enveloped json_each.
    const mine = await call("/api/me/reports", { headers: { Cookie: student.cookie } });
    expect(mine.status).toBe(200);
    const mineItems = z.object({ items: z.array(z.object({ activityId: z.string() })) }).parse(await mine.json());
    expect(mineItems.items.map((item) => item.activityId)).toContain(created.activityId);

    // GET /activities/:id/live decodes the backfilled flags envelope.
    const live = await call(`/api/activities/${created.activityId}/live`, { headers: { Cookie: teacherCookie } });
    expect(live.status).toBe(200);
    const liveBody = ActivityLiveSchema.parse(await live.json());
    const liveStudent = liveBody.students.find((entry) => entry.id === participantId);
    expect(liveStudent?.flags).toEqual([{ id: "f1", type: "math" }]);

    // GET /admin/actions decodes the backfilled admin JSON envelopes.
    const actions = await call("/api/admin/actions", { headers: { Cookie: adminCookie } });
    expect(actions.status).toBe(200);
    const actionItems = z
      .object({
        items: z.array(z.object({ action: z.string(), before: z.unknown(), after: z.unknown() })),
      })
      .parse(await actions.json());
    const probe = actionItems.items.find((item) => item.action === "backfill.probe");
    expect(probe?.before).toEqual({ status: "before" });
    expect(probe?.after).toEqual({ status: "after", models: ["m1"] });
  });

  it("leaves non-object roots, JSON-null entries, and pseudonym-less entries untouched instead of crashing", async () => {
    const created = await classroomWithActivity(teacherCookie, "損壞回填班");
    const at = new Date().toISOString();
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', $teacher, $students, $at, $at)`,
      {
        id: created.activityId,
        at,
        teacher: JSON.stringify({ topicTitle: "t", classReport: null }),
        // Both entry shapes are external corruption (app writers always wrote
        // entries with a pseudonym): a JSON-null entry and an entry without
        // the pseudonym the participantName fallback needs. The migration
        // preserves them verbatim instead of dropping or half-upcasting;
        // strict decode then rejects the row (report_failed), exactly as the
        // pre-envelope schemas did.
        students: JSON.stringify({ p_null: null, p_nopseudo: { analysis: null, violations: [] } }),
      },
    );

    await runBackfill();

    const row = await one<{ teacher_report: string; student_reports: string }>(
      env.DB,
      "SELECT teacher_report, student_reports FROM reports WHERE activity_id = $id",
      { id: created.activityId },
    );
    expect(JSON.parse(String(row?.student_reports))).toEqual({
      v: 1,
      data: { p_null: null, p_nopseudo: { analysis: null, violations: [] } },
    });

    const res = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(res.status).toBe(500);
    expect(str(await res.json(), "code")).toBe("report_failed");

    // A valid-JSON non-object root (only external corruption) must not crash
    // the migration either — the guard skips it and the row stays bare.
    await run(env.DB, 'UPDATE reports SET student_reports = \'[{"pseudonym":"a"}]\' WHERE activity_id = $id', {
      id: created.activityId,
    });
    await runBackfill();
    expect(
      await one<{ student_reports: string }>(env.DB, "SELECT student_reports FROM reports WHERE activity_id = $id", {
        id: created.activityId,
      }),
    ).toEqual({ student_reports: '[{"pseudonym":"a"}]' });
  });
});
