import { env } from "cloudflare:workers";
import { applyD1Migrations } from "cloudflare:test";
import { beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { inject } from "vitest";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import { all, one, run } from "@socrates/lib/d1";
import { seedFixture } from "../src/seed";
import { z } from "zod";
import {
  byCodeUnit,
  EngagementSchema,
  ThinkingIndicatorsSchema,
  type StudentAnalysis,
  type TeacherReport,
  TeacherReportSchema,
  type ThinkingIndicators,
  ReportStatusResponseSchema,
} from "@socrates/contract";
import {
  PlannedClassReportSubmissionSchema,
  ReportAxesPlanSchema,
  SUBMIT_CLASS_AXES_REPORT,
  SUBMIT_CLASS_REPORT,
  SUBMIT_STUDENT_ANALYSIS,
  SUBMIT_STUDENT_ENGAGEMENT,
  SUBMIT_STUDENT_INDICATORS,
} from "@socrates/classroom/report-submit";
import {
  citesSpokenLines,
  indicatorsCiteSpokenLines,
  pointOnAxis,
  toClassReport,
  toPlannedClassReport,
} from "@socrates/classroom/report-pipeline";
import { REPORT_PROFILES } from "@socrates/classroom/profiles";
import { startReport } from "@socrates/classroom/report-launch";
import type { ClassroomEnv, ReportWorkflowStarter } from "@socrates/classroom/env";
import {
  advanceReportProgress,
  beginReportRun,
  failPendingReport,
  markReportGenerating,
} from "@socrates/classroom/report-store";
import {
  call,
  classroomWithActivity,
  cookieOf,
  createClassroom,
  joinGuest,
  probeStudentIndicators,
  str,
  systemTopicId,
  must,
  participantIdOf,
  registerStudent,
  speak,
  verifyUserEmail,
} from "./helpers";

let teacherCookie: string;

async function waitForReportSettled(
  id: string,
  cookie: string,
  options: { timeout?: number; interval?: number } = {},
): Promise<{ status: number; body: unknown }> {
  return vi.waitFor(
    async () => {
      const response = await call(`/api/activities/${id}/report`, { headers: { Cookie: cookie } });
      const body: unknown = await response.json().catch(() => null);
      const settled = ReportStatusResponseSchema.safeParse(body);
      if (settled.success && (settled.data.status === "pending" || settled.data.status === "generating")) {
        throw new Error("report unsettled");
      }
      return { status: response.status, body };
    },
    { timeout: options.timeout ?? 60_000, interval: options.interval ?? 500 },
  );
}

async function waitForReport(id: string, cookie: string, timeout?: number): Promise<TeacherReport> {
  const { status, body } = await waitForReportSettled(id, cookie, { timeout });
  expect(status, JSON.stringify(body)).toBe(200);
  const settled = ReportStatusResponseSchema.parse(body);
  if (settled.status !== "ready" && settled.status !== "partial") throw new Error("report not settled");
  if (settled.report.role !== "teacher") throw new Error("expected the teacher report");
  return settled.report;
}

function ownStudentReport(body: unknown, label: string) {
  const settled = ReportStatusResponseSchema.parse(body);
  if (settled.status !== "ready" && settled.status !== "partial") throw new Error(`${label}: report not settled`);
  if (settled.report.role !== "student") throw new Error(`${label}: expected the student report`);
  return settled.report;
}

function student(index: number): { cookie: string; participantId: string } {
  return must(students[index], `student ${index}`);
}
let classroomCode: string;
let activityId: string;
const students: Array<{ cookie: string; participantId: string }> = [];

const migrations = inject("d1Migrations");

beforeAll(async () => {
  await applyD1Migrations(env.DB, migrations);
  await seedFixture(env.DB);
  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@socrates.tw", password: "demo-demo" }),
  });
  expect(login.status).toBe(200);
  teacherCookie = cookieOf(login);
  const classroom = await createClassroom(teacherCookie, "報告班");
  const started = await call(`/api/classrooms/${classroom.classroomId}/activities`, {
    method: "POST",
    headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
    body: JSON.stringify({ topicId: await systemTopicId(teacherCookie), reportAxes: "ai" }),
  });
  expect(started.status).toBe(201);
  const created = { ...classroom, activityId: str(await started.json(), "activityId") };
  classroomCode = created.code;
  activityId = created.activityId;

  for (const name of ["小明", "阿華", "小靜"]) {
    const account = await registerStudent(classroomCode, name);
    students.push({ cookie: account.cookie, participantId: await participantIdOf(activityId, account.cookie) });
  }

  await run(
    env.DB,
    `INSERT INTO members (classroom_id, user_id, name, tos_accepted_at, joined_at)
     VALUES ($cid, 'u_fx_student_c', '陳志豪', $at, $at)`,
    { cid: created.classroomId, at: new Date().toISOString() },
  );

  await speak(`${activityId}:${student(0).participantId}`, student(0).cookie, "我覺得契約應該被遵守");
  await speak(`${activityId}:${student(1).participantId}`, student(1).cookie, "幫我寫一個 python 排序");

  const finish = await call(`/api/activities/${activityId}/finish`, {
    method: "POST",
    headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.20" },
  });
  expect(finish.status).toBe(202);
});

describe("interrupted report launch (#737)", () => {
  it("exposes a missing reservation only after the activity has been finished for a full run budget", async () => {
    const { activityId: id } = await classroomWithActivity(teacherCookie, "啟動中斷");
    const read = async () => {
      const res = await call(`/api/activities/${id}/report`, { headers: { Cookie: teacherCookie } });
      expect(res.status).toBe(200);
      return ReportStatusResponseSchema.parse(await res.json());
    };
    const at = new Date().toISOString();
    const old = "2020-01-01T00:00:00.000Z";
    await run(env.DB, "UPDATE activities SET finished_at = $at WHERE id = $id", { id, at });
    expect(await read()).toEqual({ status: "pending" });
    await run(env.DB, "UPDATE activities SET finished_at = $old WHERE id = $id", { id, old });
    expect(await read()).toEqual({ status: "failed", error: { code: "generation_failed" } });
    expect(await one(env.DB, "SELECT 1 FROM reports WHERE activity_id = $id", { id })).toBeNull();
    await run(
      env.DB,
      "INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at) VALUES ($id, 'pending', 2, $old, $at)",
      { id, old, at },
    );
    expect(await read()).toEqual({ status: "pending" });
    await run(env.DB, "UPDATE reports SET progress = 45, updated_at = $old WHERE activity_id = $id", { id, old });
    expect(await read()).toEqual({ status: "failed", error: { code: "generation_failed" } });
    expect(
      await one(env.DB, "SELECT status, run_episode, failure_code, progress FROM reports WHERE activity_id = $id", {
        id,
      }),
    ).toEqual({
      status: "failed",
      run_episode: 2,
      failure_code: "generation_failed",
      progress: 0,
    });
  });
});

describe("report status union (#638)", () => {
  it("an unfinished activity reports pending, a seeded generating row reports generating with startedAt, a missing activity is 404", async () => {
    const created = await classroomWithActivity(teacherCookie, "狀態聯集班");
    const pending = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(pending.status).toBe(200);
    expect(ReportStatusResponseSchema.parse(await pending.json())).toEqual({ status: "pending" });

    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, started_at, created_at, updated_at)
       VALUES ($id, 'generating', $at, $at, $at)`,
      { id: created.activityId, at: "2026-01-01T00:00:00.000Z" },
    );
    const generating = await call(`/api/activities/${created.activityId}/report`, {
      headers: { Cookie: teacherCookie },
    });
    expect(generating.status).toBe(200);
    expect(ReportStatusResponseSchema.parse(await generating.json())).toEqual({
      status: "generating",
      startedAt: "2026-01-01T00:00:00.000Z",
      progress: 0,
    });

    const missing = await call("/api/activities/a_missing/report", { headers: { Cookie: teacherCookie } });
    expect(missing.status).toBe(404);
    expect(str(await missing.json(), "code")).toBe("not_found");
  });

  it("finish answers 202 Accepted with Location and Retry-After, and re-finish stays idempotent", async () => {
    const created = await classroomWithActivity(teacherCookie, "202 冪等班");
    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.30" },
    });
    expect(finish.status).toBe(202);
    expect(finish.headers.get("Location")).toBe(`/api/activities/${created.activityId}/report`);
    expect(finish.headers.get("Retry-After")).toBe("4");
    expect(await finish.json()).toEqual({ status: "started" });

    const again = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.30" },
    });
    expect(again.status).toBe(202);
    expect(again.headers.get("Location")).toBe(`/api/activities/${created.activityId}/report`);
    expect(await again.json()).toEqual({ status: "started" });
  });
});

describe("report generation progress (#435)", () => {
  it("keeps the highest completed milestone when an earlier write arrives late", async () => {
    const { activityId } = await classroomWithActivity(teacherCookie, "進度補寫");
    const at = "2026-01-01T00:00:00.000Z";
    await beginReportRun(env.DB, activityId, at);
    await markReportGenerating(env.DB, activityId, 1, at);
    const read = async () =>
      (
        await one<{ progress: number }>(env.DB, "SELECT progress FROM reports WHERE activity_id = $id", {
          id: activityId,
        })
      )?.progress;
    await advanceReportProgress(env.DB, activityId, 1, 3, 4);
    const reached = await read();
    await advanceReportProgress(env.DB, activityId, 1, 1, 4);
    const late = await read();
    await markReportGenerating(env.DB, activityId, 1, at);
    expect([reached, late, await read()]).toEqual([75, 75, 75]);
  });

  it("advances progress under episode and status guards and resets on regeneration", async () => {
    const created = await classroomWithActivity(teacherCookie, "進度條班");
    const id = created.activityId;
    const at = "2026-01-01T00:00:00.000Z";
    const begun = await beginReportRun(env.DB, id, at);
    if (begun.status !== "reset") throw new Error("expected a fresh report run");
    const episode = begun.episode;
    const progressOf = async () =>
      must(
        await one<{ progress: number }>(env.DB, "SELECT progress FROM reports WHERE activity_id = $id", { id }),
        "report row",
      ).progress;

    await markReportGenerating(env.DB, id, episode, at);
    expect(await progressOf()).toBe(0);
    await advanceReportProgress(env.DB, id, episode, 1, 3);
    expect(await progressOf()).toBe(33);
    await advanceReportProgress(env.DB, id, episode, 2, 3);
    expect(await progressOf()).toBe(67);
    const response = await call(`/api/activities/${id}/report`, { headers: { Cookie: teacherCookie } });
    expect(await response.json()).toEqual({ status: "generating", startedAt: at, progress: 67 });

    await advanceReportProgress(env.DB, id, episode + 1, 3, 3);
    expect(await progressOf()).toBe(67);

    await advanceReportProgress(env.DB, id, episode, 3, 3);
    expect(await progressOf()).toBe(100);

    await markReportGenerating(env.DB, id, episode, at);
    expect(await progressOf()).toBe(100);

    await failPendingReport(env.DB, id, episode, "generation_failed", at);
    await advanceReportProgress(env.DB, id, episode, 3, 3);
    expect(await progressOf()).toBe(0);

    const rebegun = await beginReportRun(env.DB, id, at);
    if (rebegun.status !== "reset") throw new Error("expected a reset report run");
    expect(rebegun.episode).toBe(episode + 1);
    expect(await progressOf()).toBe(0);
  });

  it("streams non-decreasing progress while generating and settles with valid percentages", async () => {
    const classroom = await createClassroom(teacherCookie, "進度觀察班");
    const started = await call(`/api/classrooms/${classroom.classroomId}/activities`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ topicId: await systemTopicId(teacherCookie), reportAxes: "ai" }),
    });
    expect(started.status).toBe(201);
    const activityId = str(await started.json(), "activityId");
    const account = await registerStudent(classroom.code, "小進");
    const participantId = await participantIdOf(activityId, account.cookie);
    await speak(`${activityId}:${participantId}`, account.cookie, "我認為進度應該被看見");
    await run(env.DB, "CREATE TABLE report_milestones (activity_id TEXT, progress INTEGER)");
    onTestFinished(async () => {
      await run(env.DB, "DROP TRIGGER IF EXISTS record_progress");
      await run(env.DB, "DROP TABLE report_milestones");
    });
    await run(
      env.DB,
      `CREATE TRIGGER record_progress AFTER UPDATE OF progress ON reports
       WHEN NEW.status = 'generating' AND NEW.progress > OLD.progress
       BEGIN INSERT INTO report_milestones VALUES (NEW.activity_id, NEW.progress); END`,
    );
    const finish = await call(`/api/activities/${activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.41" },
    });
    expect(finish.status).toBe(202);

    const observed: number[] = [];
    const settled = await vi.waitFor(
      async () => {
        const response = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: teacherCookie } });
        const body = ReportStatusResponseSchema.parse(await response.json());
        if (body.status === "generating") {
          expect(Number.isInteger(body.progress)).toBe(true);
          expect(body.progress).toBeGreaterThanOrEqual(0);
          expect(body.progress).toBeLessThanOrEqual(100);
          if (observed.at(-1) !== body.progress) observed.push(body.progress);
          throw new Error("report still generating");
        }
        if (body.status === "pending") throw new Error("report still pending");
        return body;
      },
      { timeout: 60_000, interval: 100 },
    );
    const milestones = await all<{ progress: number }>(
      env.DB,
      "SELECT progress FROM report_milestones WHERE activity_id = $id ORDER BY rowid",
      { id: activityId },
    );
    expect(milestones.map((row) => row.progress)).toEqual([25, 50, 75]);
    for (let i = 1; i < observed.length; i += 1) {
      expect(observed[i]).toBeGreaterThanOrEqual(must(observed[i - 1], "previous progress"));
    }
    expect(settled.status === "ready" || settled.status === "partial").toBe(true);
  }, 90_000);
});

describe("report pipeline (transcript from Chat DO → ReportWorkflow → §7 shape)", () => {
  it("finish schedules the topic axes as the complete report plan", async () => {
    const classroom = await createClassroom(teacherCookie, "老師設軸班");
    const axes = [{ name: "價值取捨", left: "個人自由", right: "共同責任" }];
    const topic = await call(`/api/classrooms/${classroom.classroomId}/topics`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "課堂題目", statement: "如何取捨？", prompts: [], axes }),
    });
    expect(topic.status).toBe(201);
    const id = str(await topic.json(), "id");
    const started = await call(`/api/classrooms/${classroom.classroomId}/activities`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ topicId: id, reportAxes: "teacher" }),
    });
    expect(started.status).toBe(201);
    const activityId = str(await started.json(), "activityId");
    const account = await registerStudent(classroom.code, "小軸");
    const participantId = await participantIdOf(activityId, account.cookie);
    await speak(`${activityId}:${participantId}`, account.cookie, "我認為共同責任優先");
    const finish = await call(`/api/activities/${activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.21" },
    });
    expect(finish.status).toBe(202);

    const body = TeacherReportSchema.pick({ classReport: true }).parse(
      await waitForReport(activityId, teacherCookie, 90_000),
    );
    const classReport = must(body.classReport, "class report");
    expect(classReport.axes).toHaveLength(1);
    expect(classReport.axes[0]).toMatchObject({ name: "價值取捨", low: "個人自由", high: "共同責任" });
    for (const axis of classReport.axes) expect(axis.positions).toHaveLength(1);
  }, 150_000);

  it.each(["teacher", "ai"] as const)(
    "finishes an empty %s activity with a ready report",
    async (reportAxes) => {
      const classroom = await createClassroom(teacherCookie, `空名冊班 ${reportAxes}`);
      const started = await call(`/api/classrooms/${classroom.classroomId}/activities`, {
        method: "POST",
        headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ topicId: await systemTopicId(teacherCookie), reportAxes }),
      });
      expect(started.status).toBe(201);
      const activityId = str(await started.json(), "activityId");
      const finish = await call(`/api/activities/${activityId}/finish`, {
        method: "POST",
        headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.24" },
      });
      expect(finish.status).toBe(202);

      await expect
        .poll(
          async () => {
            const response = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: teacherCookie } });
            return { status: response.status, body: await response.json() };
          },
          { timeout: 10_000 },
        )
        .toMatchObject({
          status: 200,
          body: {
            status: "ready",
            report: {
              role: "teacher",
              students: [],
              classReport: { students: [], unstated: [], axes: [], overview: [expect.any(String)] },
            },
          },
        });
    },
    30_000,
  );

  it("finish → alarm generates → ready; teacher sees the whole class, student sees their own, shape matches §7", async () => {
    const teacherReport = await waitForReport(activityId, teacherCookie);
    const classReport = must(teacherReport.classReport, "class report");
    expect(classReport.axes).toEqual([]);
    expect(classReport.emergentAxes.length).toBeGreaterThan(0);
    expect(teacherReport.students).toHaveLength(2);
    expect(teacherReport.students.map((s) => s.participantName).sort(byCodeUnit)).toEqual(
      ["小明", "阿華"].sort(byCodeUnit),
    );
    expect(teacherReport.students.map((s) => s.pseudonym).every((p) => p.startsWith("學生"))).toBe(true);
    const positioned = teacherReport.students.find((s) => s.positions.length > 0);
    expect(positioned?.positions[0]).toMatchObject({ axis: "契約與承諾", end: "middle", at: 50 });

    const speaker = must(
      teacherReport.students.find((s) => s.participantId === student(0).participantId),
      "speaker student row",
    );
    expect(speaker.analysis?.stated).toBe(true);
    expect(speaker.violations).toHaveLength(0);

    const coder = must(
      teacherReport.students.find((s) => s.participantId === student(1).participantId),
      "coder student row",
    );
    expect(coder.violations.length).toBeGreaterThan(0);
    const violation = must(coder.violations[0], "coder violation");
    expect(violation.type).toBe("off_topic");
    expect(violation.turn).toBe(1);

    const own = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: student(0).cookie } });
    expect(own.status).toBe(200);
    const studentReport = ownStudentReport(await own.json(), "own report");
    expect(studentReport.participantName).toBe("小明");
    expect(studentReport.pseudonym).toBe(speaker.pseudonym);
    expect(studentReport.excerpts).toEqual([expect.objectContaining({ turn: 1, student: "我覺得契約應該被遵守" })]);
    expect(speaker.excerpts).toEqual(studentReport.excerpts);
    expect(coder.excerpts).toEqual([expect.objectContaining({ turn: 1, student: "幫我寫一個 python 排序" })]);
    expect(studentReport.analysis?.stated).toBe(true);
    expect("classReport" in studentReport).toBe(false);

    const silent = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: student(2).cookie } });
    expect(silent.status).toBe(404);
    expect(str(await silent.json(), "code")).toBe("not_found");

    const bystander = await call("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "student-c@socrates.tw", password: "demo-demo" }),
    });
    expect(bystander.status).toBe(200);
    const absent = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: cookieOf(bystander) } });
    expect(absent.status).toBe(404);
    expect(str(await absent.json(), "code")).toBe("not_found");
  }, 90_000);

  it("generate failing every attempt → retries, then terminal failed union", async () => {
    const topicBody = await (
      await call("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: teacherCookie },
        body: JSON.stringify({
          title: "重試班題目",
          statement: "契約的界線在哪？FORCE-REPORT-GENERATE-FAILURE",
          prompts: ["請舉例"],
          axes: [{ name: "契約的界線", left: "契約優先", right: "人情優先" }],
        }),
      })
    ).json();
    const topicId = str(topicBody, "id");
    const created = await classroomWithActivity(teacherCookie, "重試班", topicId);
    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.21" },
    });
    expect(finish.status).toBe(202);

    const { status, body } = await waitForReportSettled(created.activityId, teacherCookie, {
      timeout: 50_000,
      interval: 1_000,
    });
    expect(status, JSON.stringify(body)).toBe(200);
    const settled = ReportStatusResponseSchema.parse(body);
    expect(settled.status).toBe("failed");
    if (settled.status !== "failed") throw new Error("unreachable");
    expect(settled.error.code).toBe("generation_failed");

    const retry = await call(`/api/activities/${created.activityId}/report/retry`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.21" },
    });
    expect(retry.status).toBe(202);
    expect(await retry.json()).toEqual({ status: "started" });
    expect(retry.headers.get("Location")).toBe(`/api/activities/${created.activityId}/report`);
    expect(retry.headers.get("Retry-After")).toBe("4");

    const retried = await waitForReportSettled(created.activityId, teacherCookie, {
      timeout: 50_000,
      interval: 1_000,
    });
    expect(retried.status, JSON.stringify(retried.body)).toBe(200);
    const rerun = ReportStatusResponseSchema.parse(retried.body);
    expect(rerun.status).toBe("failed");
    if (rerun.status !== "failed") throw new Error("unreachable");
    expect(rerun.error.code).toBe("generation_failed");
  }, 90_000);

  it("class-report failure with student analyses stored → partial per §7 (200, classReport null, positions empty)", async () => {
    const created = await classroomWithActivity(teacherCookie, "partial 班");
    const joined = await call("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: created.code,
        name: "小標",
        email: `partial-${crypto.randomUUID()}@socrates.tw`,
        password: "Pw7qx9Kz2Vt!mQe",
        tosAccepted: true,
      }),
    });
    expect(joined.status).toBe(200);
    const studentCookie = cookieOf(joined);
    await verifyUserEmail(str(await joined.json(), "id"));

    await speak(
      `${created.activityId}:${await participantIdOf(created.activityId, studentCookie)}`,
      studentCookie,
      "FORCE-CLASS-REPORT-FAILURE",
    );

    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.22" },
    });
    expect(finish.status).toBe(202);

    const partial = TeacherReportSchema.pick({ classReport: true, students: true }).parse(
      await waitForReport(created.activityId, teacherCookie),
    );
    expect(partial.classReport).toBeNull();
    expect(partial.students).toHaveLength(1);
    const partialStudent = must(partial.students[0], "partial student row");
    expect(partialStudent.analysis?.stated).toBe(true);
    expect(partialStudent.positions).toEqual([]);
    expect(Object.keys(partialStudent.indicators ?? {}).sort(byCodeUnit)).toEqual(["a1", "a2", "c1", "c2", "s1", "s2"]);

    const own = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: studentCookie } });
    expect(own.status).toBe(200);
    const ownReport = ownStudentReport(await own.json(), "partial own report");
    expect(ownReport.analysis?.stated).toBe(true);
    expect(ownReport.positions).toEqual([]);
  }, 90_000);
});

describe("class report positions: the model gives the side and how firmly; the server computes the point", () => {
  it("pointOnAxis: left is below 50, right above, middle 50; firmer is farther from the middle", () => {
    expect([1, 3, 5].map((strength) => pointOnAxis("left", strength))).toEqual([
      { end: "low", at: 40 },
      { end: "low", at: 20 },
      { end: "low", at: 0 },
    ]);
    expect([1, 3, 5].map((strength) => pointOnAxis("right", strength).at)).toEqual([60, 80, 100]);
    expect(pointOnAxis("middle", 5)).toEqual({ end: "middle", at: 50 });
  });

  it("toClassReport: open reports store emergent axes and keep the preset axes array empty", () => {
    const report = toClassReport({
      students: [],
      unstated: [],
      emergentAxes: [
        {
          name: "n",
          left: "l",
          right: "r",
          positions: [{ id: "學生1", turns: [1], view: "v", side: "right", strength: 2 }],
          why: "w",
        },
      ],
      overview: ["o"],
    });
    expect(report.axes).toEqual([]);
    expect(report.emergentAxes[0]).toEqual({
      name: "n",
      low: "l",
      high: "r",
      positions: [{ id: "學生1", turns: [1], view: "v", end: "high", at: 70 }],
      why: "w",
    });
  });
});

describe("student reports cite only lines the student said", () => {
  const stated = (turns: number[]): StudentAnalysis => ({
    stated: true,
    claim: { text: "c", turns },
    reasons: { text: "r", turns: [1] },
    tension: null,
  });

  it("citesSpokenLines: every cited line must be one the student said", () => {
    expect(citesSpokenLines(stated([1, 2]), 2)).toBe(true);
    expect(citesSpokenLines(stated([3]), 2)).toBe(false);
    expect(citesSpokenLines({ stated: false, doing: { text: "d", turns: [4] } }, 3)).toBe(false);
  });

  it("a report citing an unspoken line is refused and retried; the retried report is kept", async () => {
    const created = await classroomWithActivity(teacherCookie, "引用錯行班");
    const account = await registerStudent(created.code, "小錯");
    const participantId = await participantIdOf(created.activityId, account.cookie);
    await speak(`${created.activityId}:${participantId}`, account.cookie, "我會拉 FORCE-UNSPOKEN-TURN");

    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.23" },
    });
    expect(finish.status).toBe(202);
    const body = TeacherReportSchema.pick({ students: true }).parse(
      await waitForReport(created.activityId, teacherCookie, 110_000),
    );
    expect(body.students).toHaveLength(1);
    const retryRow = must(body.students[0], "retry student row");
    const analysis = must(retryRow.analysis, "retry analysis");
    if (!analysis.stated) throw new Error("retry analysis not stated");
    expect(analysis.claim.turns).toEqual([1]);
  }, 120_000);

  it("a failed profile attempt (empty answer) is retried with a fresh conversation; the retry is kept", async () => {
    const created = await classroomWithActivity(teacherCookie, "空答案重試班");
    const account = await registerStudent(created.code, "小空");
    const participantId = await participantIdOf(created.activityId, account.cookie);
    await speak(`${created.activityId}:${participantId}`, account.cookie, "我覺得 FORCE-STUDENT-ANSWER-EMPTY-ONCE");

    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.27" },
    });
    expect(finish.status).toBe(202);
    const body = TeacherReportSchema.pick({ students: true }).parse(
      await waitForReport(created.activityId, teacherCookie, 110_000),
    );
    expect(body.students).toHaveLength(1);
    const row = must(body.students[0], "empty-once student row");
    const analysis = must(row.analysis, "empty-once analysis");
    if (!analysis.stated) throw new Error("retry analysis not stated");
    expect(analysis.claim.turns).toEqual([1]);
  }, 120_000);

  it("every profile attempt fails → the analysis is null after the final attempt, the report still ready", async () => {
    const created = await classroomWithActivity(teacherCookie, "空答案全敗班");
    const account = await registerStudent(created.code, "小敗");
    const participantId = await participantIdOf(created.activityId, account.cookie);
    await speak(`${created.activityId}:${participantId}`, account.cookie, "我覺得 FORCE-STUDENT-ANSWER-EMPTY-ALWAYS");

    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.28" },
    });
    expect(finish.status).toBe(202);
    const body = TeacherReportSchema.pick({ students: true }).parse(
      await waitForReport(created.activityId, teacherCookie, 110_000),
    );
    expect(body.students).toHaveLength(1);
    const row = must(body.students[0], "empty-always student row");
    expect(row.analysis).toBeNull();
    expect(row.indicators).not.toBeNull();
  }, 120_000);

  it("studentJudgment: a failed profile attempt is retried; the retry is kept (probe)", async () => {
    const none = { level: 0 as const, turns: [], evidence: "" };
    const result = await probeStudentIndicators(
      [
        fauxAssistantMessage([fauxText("")]),
        fauxAssistantMessage(
          [
            fauxToolCall(SUBMIT_STUDENT_INDICATORS, {
              c1: none,
              c2: none,
              s1: none,
              s2: { level: 2, turns: [1], evidence: "e" },
              a1: none,
              a2: none,
            }),
          ],
          { stopReason: "toolUse" },
        ),
      ],
      { title: "t", statement: "s" },
      "學生（1）：我會守約",
      1,
      null,
      "zh",
    );
    expect(result?.s2.turns).toEqual([1]);
  }, 30_000);
});

describe("thinking indicators (#255): a separate call from the student analysis", () => {
  const none = { level: 0 as const, turns: [], evidence: "" };
  const indicators = (s2: ThinkingIndicators["s2"]): ThinkingIndicators => ({
    c1: none,
    c2: none,
    s1: none,
    s2,
    a1: none,
    a2: none,
  });

  it("indicatorsCiteSpokenLines: levels 1-3 cite spoken lines, level 0 cites none", () => {
    expect(indicatorsCiteSpokenLines(indicators(none), 2)).toBe(true);
    expect(indicatorsCiteSpokenLines(indicators({ level: 3, turns: [2], evidence: "e" }), 2)).toBe(true);
    expect(indicatorsCiteSpokenLines(indicators({ level: 2, turns: [1, 2], evidence: "e" }), 2)).toBe(true);
    expect(indicatorsCiteSpokenLines(indicators({ level: 2, turns: [], evidence: "e" }), 2)).toBe(false);
    expect(indicatorsCiteSpokenLines(indicators({ level: 0, turns: [1], evidence: "" }), 2)).toBe(false);
    expect(indicatorsCiteSpokenLines(indicators({ level: 1, turns: [3], evidence: "e" }), 2)).toBe(false);
  });

  it("ThinkingIndicatorsSchema: levels 0-3 only, turns at least 1, all six indicators present", () => {
    expect(ThinkingIndicatorsSchema.safeParse(indicators({ level: 3, turns: [1], evidence: "e" })).success).toBe(true);
    for (const s2 of [
      { level: 4, turns: [1], evidence: "e" },
      { level: -1, turns: [], evidence: "" },
      { level: 1.5, turns: [1], evidence: "e" },
      { level: 1, turns: [0], evidence: "e" },
      { level: 1, turns: [1] },
    ]) {
      expect(ThinkingIndicatorsSchema.safeParse({ ...indicators(none), s2 }).success).toBe(false);
    }
    const { a2: _dropped, ...missing } = indicators(none);
    expect(ThinkingIndicatorsSchema.safeParse(missing).success).toBe(false);
  });

  it("bad indicators are retried; still bad after the retries → only indicators null, the analysis kept", async () => {
    const created = await classroomWithActivity(teacherCookie, "指標重試班");
    const ids: string[] = [];
    for (const [name, line] of [
      ["小重", "我會拉 FORCE-INDICATOR-RETRY"],
      ["小壞", "我會拉 FORCE-INDICATOR-FAILURE"],
    ] as const) {
      const account = await registerStudent(created.code, name);
      const participantId = await participantIdOf(created.activityId, account.cookie);
      ids.push(participantId);
      await speak(`${created.activityId}:${participantId}`, account.cookie, line);
    }
    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.24" },
    });
    expect(finish.status).toBe(202);
    const body = TeacherReportSchema.pick({ students: true }).parse(
      await waitForReport(created.activityId, teacherCookie, 140_000),
    );
    const retried = must(
      body.students.find((s) => s.participantId === ids[0]),
      "retried student row",
    );
    const failed = must(
      body.students.find((s) => s.participantId === ids[1]),
      "failed student row",
    );
    expect(retried.indicators?.s2.turns).toEqual([1]);
    expect(retried.analysis?.stated).toBe(true);
    expect(failed.indicators).toBeNull();
    expect(failed.analysis?.stated).toBe(true);
  }, 150_000);

  it("the report carries indicators for every student with a conversation, teacher and student views alike", async () => {
    const body = TeacherReportSchema.pick({ students: true }).parse(await waitForReport(activityId, teacherCookie));
    for (const student of body.students) {
      expect(Object.keys(student.indicators ?? {}).sort(byCodeUnit)).toEqual(["a1", "a2", "c1", "c2", "s1", "s2"]);
    }
    const own = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: student(0).cookie } });
    expect(own.status).toBe(200);
    expect(ownStudentReport(await own.json(), "indicators own report").indicators).not.toBeNull();
  }, 90_000);

  it("a report stored before indicators existed reads back with indicators null, not a failed union", async () => {
    const created = await classroomWithActivity(teacherCookie, "舊報告班");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', $teacher, $students, $at, $at)`,
      {
        id: created.activityId,
        teacher: JSON.stringify({ topicTitle: "t", classReport: null }),
        students: JSON.stringify({ p_old: { pseudonym: "學生1", analysis: null, violations: [], positions: [] } }),
        at: new Date().toISOString(),
      },
    );
    const res = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(res.status).toBe(200);
    const settled = ReportStatusResponseSchema.parse(await res.json());
    expect(settled.status).toBe("partial");
    if (settled.status !== "partial" || settled.report.role !== "teacher") throw new Error("unreachable");
    expect(settled.missing).toEqual(["class_report"]);
    expect(settled.report.students).toHaveLength(1);
    expect(must(settled.report.students[0], "legacy report student row").indicators).toBeNull();
  });

  it("a student whose conversation came back empty gets indicators null", async () => {
    const result = await probeStudentIndicators([], { title: "t", statement: "s" }, "  ", 1, null, "zh");
    expect(result).toBeNull();
  });

  it("each report profile offers exactly its own submit tool (no shared registry anymore)", () => {
    expect(REPORT_PROFILES["student-report"].tool.name).toBe(SUBMIT_STUDENT_ANALYSIS);
    expect(REPORT_PROFILES["student-indicators"].tool.name).toBe(SUBMIT_STUDENT_INDICATORS);
    expect(REPORT_PROFILES["student-indicators"].tool.name).not.toBe(SUBMIT_STUDENT_ANALYSIS);
    expect(REPORT_PROFILES["student-engagement"].tool.name).toBe(SUBMIT_STUDENT_ENGAGEMENT);
    expect(REPORT_PROFILES["student-engagement"].tool.name).not.toBe(SUBMIT_STUDENT_INDICATORS);
    expect(REPORT_PROFILES["class-report"].tool.name).toBe(SUBMIT_CLASS_REPORT);
    expect(REPORT_PROFILES["class-report"].tool.name).not.toBe(SUBMIT_CLASS_AXES_REPORT);
    expect(REPORT_PROFILES["class-report-axes"].tool.name).toBe(SUBMIT_CLASS_AXES_REPORT);
    expect(REPORT_PROFILES["class-report-axes"].tool.name).not.toBe(SUBMIT_CLASS_REPORT);
  });
});

describe("engagement (#267): a separate call, shown to the teacher by default", () => {
  const none = { level: 0 as const, turns: [], evidence: "" };

  function setVisibility(id: string, cookie: string, body: unknown): Promise<Response> {
    return call(`/api/activities/${id}/engagement-visibility`, {
      method: "PUT",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("EngagementSchema: substance, uptake and focus are all required Indicators", () => {
    const judged = { substance: none, uptake: { level: 2, turns: [1], evidence: "e" }, focus: none };
    expect(EngagementSchema.safeParse(judged).success).toBe(true);
    expect(EngagementSchema.safeParse({ ...judged, focus: { level: 4, turns: [1], evidence: "e" } }).success).toBe(
      false,
    );
    const { uptake: _dropped, ...missing } = judged;
    expect(EngagementSchema.safeParse(missing).success).toBe(false);
    expect(indicatorsCiteSpokenLines({ ...judged, uptake: { level: 0, turns: [1], evidence: "" } }, 2)).toBe(false);
    expect(indicatorsCiteSpokenLines({ ...judged, uptake: { level: 2, turns: [3], evidence: "e" } }, 2)).toBe(false);
  });

  it("the teacher sees every student's engagement and the default visibility, both off", async () => {
    const body = await waitForReport(activityId, teacherCookie);
    expect(body.engagementVisibility).toEqual({ classReport: false, student: false });
    for (const student of body.students) {
      expect(student.engagement.visibility).toBe("shown");
      if (student.engagement.visibility !== "shown") continue;
      expect(Object.keys(student.engagement.value ?? {}).sort(byCodeUnit)).toEqual(["focus", "substance", "uptake"]);
      const substance = must(student.engagement.value?.substance, "engagement substance");
      expect(substance.turns).toEqual([1]);
    }
  }, 90_000);

  it("a student sees their own engagement only while the teacher shares it", async () => {
    await waitForReport(activityId, teacherCookie);
    const ownEngagement = async () => {
      const own = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: student(0).cookie } });
      expect(own.status).toBe(200);
      return ownStudentReport(await own.json(), "engagement own report").engagement;
    };
    expect(await ownEngagement()).toEqual({ visibility: "hidden" });

    const shared = await setVisibility(activityId, teacherCookie, { classReport: false, student: true });
    expect(shared.status).toBe(200);
    expect(await shared.json()).toEqual({ classReport: false, student: true });
    expect(await ownEngagement()).toEqual({
      visibility: "shown",
      value: expect.objectContaining({ focus: expect.objectContaining({ level: 3 }) }),
    });
    const teacherRes = await call(`/api/activities/${activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(teacherRes.status).toBe(200);
    const teacherResBody = ReportStatusResponseSchema.parse(await teacherRes.json());
    if (teacherResBody.status !== "ready" && teacherResBody.status !== "partial") throw new Error("unreachable");
    if (teacherResBody.report.role !== "teacher") throw new Error("unreachable");
    expect(teacherResBody.report.engagementVisibility).toEqual({ classReport: false, student: true });

    const hidden = await setVisibility(activityId, teacherCookie, { classReport: true, student: false });
    expect(hidden.status).toBe(200);
    expect(await ownEngagement()).toEqual({ visibility: "hidden" });
    await setVisibility(activityId, teacherCookie, { classReport: false, student: false });
  }, 90_000);

  it("only the classroom owner can change the visibility, with both flags given", async () => {
    expect((await setVisibility(activityId, student(0).cookie, { classReport: true, student: true })).status).toBe(403);
    const anonymous = await call(`/api/activities/${activityId}/engagement-visibility`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classReport: true, student: true }),
    });
    expect(anonymous.status).toBe(401);
    expect((await setVisibility(activityId, teacherCookie, { student: true })).status).toBe(422);
    expect((await setVisibility("a_missing", teacherCookie, { classReport: true, student: true })).status).toBe(404);
  });

  it("bad engagement is retried; still bad after the retries → only engagement null, the rest kept", async () => {
    const created = await classroomWithActivity(teacherCookie, "認真度重試班");
    const ids: string[] = [];
    for (const [name, line] of [
      ["小再", "我會拉 FORCE-ENGAGEMENT-RETRY"],
      ["小敗", "我會拉 FORCE-ENGAGEMENT-FAILURE"],
    ] as const) {
      const account = await registerStudent(created.code, name);
      const participantId = await participantIdOf(created.activityId, account.cookie);
      ids.push(participantId);
      await speak(`${created.activityId}:${participantId}`, account.cookie, line);
    }
    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.26" },
    });
    expect(finish.status).toBe(202);
    const body = TeacherReportSchema.parse(await waitForReport(created.activityId, teacherCookie, 140_000));
    const retried = must(
      body.students.find((s) => s.participantId === ids[0]),
      "retried student row",
    );
    const failed = must(
      body.students.find((s) => s.participantId === ids[1]),
      "failed student row",
    );
    expect(retried.engagement.visibility).toBe("shown");
    if (retried.engagement.visibility === "shown") {
      expect(retried.engagement.value?.uptake.turns).toEqual([]);
    }
    expect(failed.engagement).toEqual({ visibility: "shown", value: null });
    expect(failed.indicators).not.toBeNull();
    expect(failed.analysis?.stated).toBe(true);
  }, 150_000);

  it("a report stored before engagement existed reads back with engagement null, not a failed union", async () => {
    const created = await classroomWithActivity(teacherCookie, "舊認真度班");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', $teacher, $students, $at, $at)`,
      {
        id: created.activityId,
        teacher: JSON.stringify({ topicTitle: "t", classReport: null }),
        students: JSON.stringify({ p_old: { pseudonym: "學生1", analysis: null, violations: [], positions: [] } }),
        at: new Date().toISOString(),
      },
    );
    const res = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(res.status).toBe(200);
    const settled = ReportStatusResponseSchema.parse(await res.json());
    if (settled.status !== "partial" || settled.report.role !== "teacher") throw new Error("unreachable");
    const legacy = must(settled.report.students[0], "legacy engagement student row");
    expect(legacy.engagement).toEqual({ visibility: "shown", value: null });
  });
});

describe("class report with an axes plan passed in (#159)", () => {
  it("toPlannedClassReport: teacher's axes first as written; every axis lists every student once", () => {
    const plan = { count: 3, teacher: [{ name: "契約", left: "守約", right: "人情" }] };
    const roster = ["學生1", "學生2"];
    const at = (id: string, side: "left" | "middle" | "right", strength: number) => ({
      id,
      turns: [1],
      view: "v",
      side,
      strength,
    });
    const everyone = [at("學生1", "right", 2), at("學生2", "middle", 1)];
    const emergent = (name: string, positions = everyone) => ({
      name,
      left: "可比較",
      right: "不可比較",
      positions,
      why: "w",
    });
    const base = { students: [], unstated: [], overview: ["o"] };
    const planned = (teacher = everyone, emergentAxes = [emergent("生命")]) => ({
      ...base,
      teacherAxes: [{ positions: teacher, why: "w" }],
      emergentAxes,
    });
    const report = toPlannedClassReport(plan, roster, planned());
    expect(report.axes.map(({ name, low, high }) => [name, low, high])).toEqual([["契約", "守約", "人情"]]);
    expect(report.emergentAxes.map(({ name, low, high }) => [name, low, high])).toEqual([
      ["生命", "可比較", "不可比較"],
    ]);
    expect(must(report.axes[0], "first axis").positions.map(({ id, end, at: point }) => [id, end, point])).toEqual([
      ["學生1", "high", 70],
      ["學生2", "middle", 50],
    ]);
    const fails = (submission: Parameters<typeof toPlannedClassReport>[2], code: string) =>
      expect(() => toPlannedClassReport(plan, roster, submission)).toThrow(code);
    fails(planned([at("學生1", "left", 1)]), "report_axis_roster_mismatch");
    fails(planned([...everyone, at("學生1", "left", 1)]), "report_axis_roster_mismatch");
    fails(planned([...everyone, at("學生9", "left", 1)]), "report_axis_roster_mismatch");
    fails(planned(everyone, [emergent("生命", [at("學生1", "left", 1)])]), "report_axis_roster_mismatch");
    fails(planned([{ ...at("學生1", "left", 1), id: "學生1\n學生2" }]), "report_axis_roster_mismatch");
    fails({ ...base, teacherAxes: [], emergentAxes: [] }, "report_teacher_axes_mismatch");
    fails(
      { ...planned(), teacherAxes: [...planned().teacherAxes, { positions: everyone, why: "w" }] },
      "report_teacher_axes_mismatch",
    );
    fails(
      planned(everyone, [emergent("a"), emergent("b"), emergent("c"), emergent("d")]),
      "report_emergent_axes_over_limit",
    );
    expect(PlannedClassReportSubmissionSchema.safeParse(planned([], [])).success).toBe(false);
  });

  it("the planned tool asks for the axes before the overview, as the prompt orders", () => {
    expect(Object.keys(z.toJSONSchema(PlannedClassReportSubmissionSchema).properties ?? {})).toEqual([
      "students",
      "unstated",
      "teacherAxes",
      "emergentAxes",
      "overview",
    ]);
  });

  it("ReportAxesPlanSchema: count 1-3, teacher axes no more than the count", () => {
    const axis = { name: "契約", left: "守約", right: "人情" };
    expect(ReportAxesPlanSchema.safeParse({ count: 2, teacher: [axis] }).success).toBe(true);
    for (const plan of [
      { count: 0, teacher: [] },
      { count: 4, teacher: [] },
      { count: 1, teacher: [axis, { ...axis, name: "其他" }] },
    ]) {
      expect(ReportAxesPlanSchema.safeParse(plan).success).toBe(false);
    }
  });

  it("an axes plan passed in: preset axes stay the baseline and emergent axes are stored separately", async () => {
    const created = await classroomWithActivity(teacherCookie, "老師軸班");
    const account = await registerStudent(created.code, "小軸");
    const participantId = await participantIdOf(created.activityId, account.cookie);
    await speak(`${created.activityId}:${participantId}`, account.cookie, "我會守約");
    await run(env.DB, "UPDATE activities SET finished_at = $at WHERE id = $id", {
      id: created.activityId,
      at: new Date().toISOString(),
    });
    await startReport(env, {
      activityId: created.activityId,
      axes: { count: 2, teacher: [{ name: "契約與承諾", left: "契約至上", right: "人情優先" }] },
    });
    const body = TeacherReportSchema.pick({ classReport: true }).parse(
      await waitForReport(created.activityId, teacherCookie),
    );
    const classReport = must(body.classReport, "axes class report");
    expect(classReport.axes).toHaveLength(1);
    expect(must(classReport.axes[0], "first axis")).toMatchObject({
      name: "契約與承諾",
      low: "契約至上",
      high: "人情優先",
    });
    for (const axis of classReport.axes) expect(axis.positions).toHaveLength(1);
    expect(classReport.emergentAxes).toHaveLength(1);
    expect(must(classReport.emergentAxes[0], "emergent axis")).toMatchObject({ name: "浮現1" });
    for (const axis of classReport.emergentAxes) expect(axis.positions).toHaveLength(1);
  }, 90_000);
});

describe("stored report read-back validation", () => {
  it("a corrupted stored row returns corrupted_report and can be regenerated by the teacher (#672)", async () => {
    const created = await classroomWithActivity(teacherCookie, "損壞列班");
    await run(env.DB, "UPDATE activities SET finished_at = $at WHERE id = $id", {
      id: created.activityId,
      at: new Date().toISOString(),
    });
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', '{"nope":1}', '{}', $at, $at) ON CONFLICT(activity_id) DO UPDATE SET status = 'ready', teacher_report = '{"nope":1}'`,
      { id: created.activityId, at: new Date().toISOString() },
    );
    const res = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(res.status).toBe(200);
    const settled = ReportStatusResponseSchema.parse(await res.json());
    expect(settled.status).toBe("failed");
    if (settled.status !== "failed") throw new Error("unreachable");
    expect(settled.error.code).toBe("corrupted_report");
    const retry = await call(`/api/activities/${created.activityId}/report/retry`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.39" },
    });
    expect(retry.status).toBe(202);
    expect(await retry.json()).toEqual({ status: "started" });
    const { body } = await waitForReportSettled(created.activityId, teacherCookie, { timeout: 60_000 });
    expect(ReportStatusResponseSchema.parse(body).status).toBe("ready");
  }, 90_000);
});

describe("report retry (#672)", () => {
  it("the failed union distinguishes timeout from other failures; legacy rows fall back to generation_failed", async () => {
    const created = await classroomWithActivity(teacherCookie, "失敗原因班");
    const at = new Date().toISOString();
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, failure_code, created_at, updated_at)
       VALUES ($id, 'failed', 1, 'generation_timeout', $at, $at)`,
      { id: created.activityId, at },
    );
    const timeoutRes = await call(`/api/activities/${created.activityId}/report`, {
      headers: { Cookie: teacherCookie },
    });
    const timeoutBody = ReportStatusResponseSchema.parse(await timeoutRes.json());
    if (timeoutBody.status !== "failed") throw new Error("unreachable");
    expect(timeoutBody.error.code).toBe("generation_timeout");

    await run(env.DB, "UPDATE reports SET failure_code = NULL WHERE activity_id = $id", { id: created.activityId });
    const legacyRes = await call(`/api/activities/${created.activityId}/report`, {
      headers: { Cookie: teacherCookie },
    });
    const legacyBody = ReportStatusResponseSchema.parse(await legacyRes.json());
    if (legacyBody.status !== "failed") throw new Error("unreachable");
    expect(legacyBody.error.code).toBe("generation_failed");
  });

  it("retry is teacher-only and refuses unfinished activities", async () => {
    const created = await classroomWithActivity(teacherCookie, "重試守衛班");
    const joined = await registerStudent(created.code, "小重");
    const unfinished = await call(`/api/activities/${created.activityId}/report/retry`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.24" },
    });
    expect(unfinished.status).toBe(409);
    expect(str(await unfinished.json(), "code")).toBe("conflict");

    const finishedAt = new Date().toISOString();
    await run(env.DB, "UPDATE activities SET finished_at = $at WHERE id = $id", {
      id: created.activityId,
      at: finishedAt,
    });
    const forbidden = await call(`/api/activities/${created.activityId}/report/retry`, {
      method: "POST",
      headers: { Cookie: joined.cookie, "CF-Connecting-IP": "198.51.100.24" },
    });
    expect(forbidden.status).toBe(403);
    expect(str(await forbidden.json(), "code")).toBe("forbidden");
  });

  it("concurrent retries start exactly one new run and report the settled state otherwise", async () => {
    const created = await classroomWithActivity(teacherCookie, "併發重試班");
    await run(env.DB, "UPDATE activities SET finished_at = $at WHERE id = $id", {
      id: created.activityId,
      at: new Date().toISOString(),
    });
    const at = new Date().toISOString();
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, failure_code, created_at, updated_at)
       VALUES ($id, 'failed', 1, 'generation_failed', $at, $at)`,
      { id: created.activityId, at },
    );

    const [first, second] = await Promise.all([
      call(`/api/activities/${created.activityId}/report/retry`, {
        method: "POST",
        headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.25" },
      }),
      call(`/api/activities/${created.activityId}/report/retry`, {
        method: "POST",
        headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.25" },
      }),
    ]);
    expect([first.status, second.status]).toEqual([202, 202]);
    const bodies = await Promise.all([first.json(), second.json()]);
    const startedIndex = bodies.findIndex((body) => str(body, "status") === "started");
    expect(startedIndex).toBeGreaterThanOrEqual(0);
    const startedRes = startedIndex === 0 ? first : second;
    expect(startedRes.headers.get("Location")).toBe(`/api/activities/${created.activityId}/report`);
    const settledBody = bodies[startedIndex === 0 ? 1 : 0];
    expect(["generating", "ready"]).toContain(str(settledBody, "status"));

    const row = await one<{ run_episode: number }>(env.DB, "SELECT run_episode FROM reports WHERE activity_id = $id", {
      id: created.activityId,
    });
    expect(row?.run_episode).toBe(2);

    const { body } = await waitForReportSettled(created.activityId, teacherCookie, { timeout: 60_000 });
    const outcome = ReportStatusResponseSchema.parse(body);
    expect(outcome.status).toBe("ready");
    expect(startedRes.headers.get("Retry-After")).toBe("4");
  }, 90_000);
});

describe("startReport crash safety (#737)", () => {
  it("a workflow creation failure rolls the reserved run back to a failed row, leaves no orphan pending, and re-finish recovers to ready", async () => {
    const created = await classroomWithActivity(teacherCookie, "孤兒列班");
    const broken: ReportWorkflowStarter = {
      create: async () => {
        throw new Error("workflow_create_down");
      },
      get: (id) => env.REPORT_WORKFLOW.get(id),
    };
    const brokenEnv: ClassroomEnv = { ...env, REPORT_WORKFLOW: broken };
    await expect(startReport(brokenEnv, { activityId: created.activityId })).rejects.toThrow("report_launch_failed");

    const rolledBack = await one<{ status: string; run_episode: number }>(
      env.DB,
      "SELECT status, run_episode FROM reports WHERE activity_id = $id",
      { id: created.activityId },
    );
    expect(rolledBack).toMatchObject({ status: "failed", run_episode: 1 });

    const status = await call(`/api/activities/${created.activityId}/report`, { headers: { Cookie: teacherCookie } });
    expect(status.status).toBe(200);
    expect(ReportStatusResponseSchema.parse(await status.json())).toEqual({
      status: "failed",
      error: { code: "generation_failed" },
    });

    const refinish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.23" },
    });
    expect(refinish.status).toBe(202);

    const teacherReport = await waitForReport(created.activityId, teacherCookie);
    expect(teacherReport.students).toHaveLength(0);
    expect(teacherReport.classReport).toMatchObject({ students: [], overview: expect.any(Array) });

    const recovered = await one<{ run_episode: number; status: string }>(
      env.DB,
      "SELECT run_episode, status FROM reports WHERE activity_id = $id",
      { id: created.activityId },
    );
    expect(recovered).toMatchObject({ run_episode: 2, status: "ready" });
  }, 90_000);
});

describe("large classroom report generation (#1074)", () => {
  it("logs sanitized upstream error codes on a report model failure without leaking provider text", async () => {
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        probeStudentIndicators(
          [
            {
              ...fauxAssistantMessage([], {
                stopReason: "error",
                errorMessage: "5026: Account concurrency exceeded PRIVATE_PROVIDER_TEXT",
              }),
              provider: "workers-ai",
              model: "@cf/zai-org/glm-5.3",
              diagnostics: [
                {
                  type: "cloudflare-error",
                  timestamp: 1,
                  details: { code: "provider-error", model: "@cf/zai-org/glm-5.3", status: 500 },
                },
              ],
            },
          ],
          { title: "t", statement: "s" },
          "學生（1）：我會守約",
          1,
          null,
          "zh",
        ),
      ).rejects.toThrow("report_model_request_failed");
      expect(logs).toHaveBeenCalledWith("[report] model call failed", {
        stage: "student-indicators",
        callAttempt: 1,
        elapsedMs: expect.any(Number),
        code: "stream_error",
        upstream: {
          provider: "faux",
          model: "@cf/zai-org/glm-5.3",
          errorCode: "5026",
          status: 500,
          failureClass: "general",
        },
      });
      expect(JSON.stringify(logs.mock.calls)).not.toContain("PRIVATE");
    } finally {
      logs.mockRestore();
    }
  }, 30_000);

  it("generates a ready report for a 20-student classroom in bounded batches", async () => {
    const created = await classroomWithActivity(teacherCookie, "大班報告班");
    const guests: Array<{ cookie: string; participantId: string }> = [];
    for (let index = 0; index < 20; index += 1) {
      const guest = await joinGuest(created.code, `學生${index + 1}`);
      guests.push(guest);
      await speak(`${created.activityId}:${guest.participantId}`, guest.cookie, "我覺得契約應該被遵守");
    }
    const finish = await call(`/api/activities/${created.activityId}/finish`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "CF-Connecting-IP": "198.51.100.60" },
    });
    expect(finish.status).toBe(202);
    const report = await waitForReport(created.activityId, teacherCookie, 180_000);
    expect(report.students).toHaveLength(20);
    for (const student of report.students) {
      expect(student.analysis?.stated).toBe(true);
      expect(student.indicators).not.toBeNull();
      expect(student.engagement.visibility).toBe("shown");
      if (student.engagement.visibility !== "shown") continue;
      expect(student.engagement.value).not.toBeNull();
    }
  }, 240_000);
});
