import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { z } from "zod";
import { ReportStatusResponseSchema } from "@socrates/contract";
import { one, run } from "@socrates/lib/d1";
import { seedFixture } from "../src/seed";
import { call, classroomWithActivity, cookieOf, participantIdOf, registerStudent } from "./helpers";

const migrations = inject("d1Migrations");
const backfill = migrations.filter((migration) => migration.name.startsWith("035"));
const before035 = migrations.filter((migration) => !migration.name.startsWith("035"));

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
  await applyD1Migrations(env.DB, before035);
  await seedFixture(env.DB);
  teacherCookie = await login("demo@socrates.tw", "demo-demo");
  adminCookie = await login("admin@socrates.tw", "demo-demo");
});

describe("migration 035: versioned stored-JSON backfill (#637)", () => {
  it("wraps legacy bare JSON rows in { v: 1, data } and the API reads them back", async () => {
    const created = await classroomWithActivity(teacherCookie, "回填班");
    const student = await registerStudent(created.code, "回填生");
    const participantId = await participantIdOf(created.activityId, student.cookie);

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
    expect(await enveloped("after_json", "admin_actions", "action = 'backfill.probe'", {})).toEqual({ enveloped: 0 });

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
    const action = await one<{ before_json: string; after_json: string }>(
      env.DB,
      "SELECT before_json, after_json FROM admin_actions WHERE action = 'backfill.probe'",
      {},
    );
    expect(JSON.parse(String(action?.before_json))).toEqual({ v: 1, data: { status: "before" } });
    expect(JSON.parse(String(action?.after_json))).toEqual({ v: 1, data: { status: "after", models: ["m1"] } });

    const teacherReport = await call(`/api/activities/${created.activityId}/report`, {
      headers: { Cookie: teacherCookie },
    });
    expect(teacherReport.status).toBe(200);
    const teacherBody = ReportStatusResponseSchema.parse(await teacherReport.json());
    if (teacherBody.status !== "ready" && teacherBody.status !== "partial") throw new Error("report unsettled");
    if (teacherBody.report.role !== "teacher") throw new Error("expected the teacher report");
    expect(teacherBody.report.students).toHaveLength(1);
    expect(teacherBody.report.students[0]?.pseudonym).toBe("學生1");

    const ownReport = await call(`/api/activities/${created.activityId}/report`, {
      headers: { Cookie: student.cookie },
    });
    expect(ownReport.status).toBe(200);
    const settled = ReportStatusResponseSchema.parse(await ownReport.json());
    if (settled.status !== "ready" && settled.status !== "partial") throw new Error("report unsettled");
    if (settled.report.role !== "student") throw new Error("expected the student report");
    const own = settled.report;
    expect(own.pseudonym).toBe("學生1");
    expect(own.participantName).toBe("學生1");
    expect(own.indicators).toBeNull();
    expect(own.positions).toEqual([]);

    const mine = await call("/api/me/reports", { headers: { Cookie: student.cookie } });
    expect(mine.status).toBe(200);
    const mineItems = z.object({ items: z.array(z.object({ activityId: z.string() })) }).parse(await mine.json());
    expect(mineItems.items.map((item) => item.activityId)).toContain(created.activityId);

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
    expect(res.status).toBe(200);
    const settled = ReportStatusResponseSchema.parse(await res.json());
    expect(settled.status).toBe("failed");
    if (settled.status !== "failed") throw new Error("unreachable");
    expect(settled.error.code).toBe("corrupted_report");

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
