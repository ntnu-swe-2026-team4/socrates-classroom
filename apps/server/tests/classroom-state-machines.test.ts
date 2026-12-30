import { env } from "cloudflare:workers";
import { applyD1Migrations, introspectWorkflowInstance } from "cloudflare:test";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { z } from "zod";
import { batch, one, run } from "@socrates/lib/d1";
import { nowIso } from "@socrates/lib";
import { ApiError, type StudentLive } from "@socrates/contract";
import {
  beginReportRetry,
  beginReportRun,
  completeReport,
  failPendingReport,
  isReportStatusTransition,
  isTerminalReportStatus,
  markReportGenerating,
  reclaimExpiredLaunch,
  REPORT_STATUSES,
} from "@socrates/classroom/report-store";
import { retryReport, startReport } from "@socrates/classroom/report-launch";
import type { ReportWorkflowParams } from "@socrates/classroom/env";
import { reportStepConfig } from "@socrates/classroom/report-workflow";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";
import {
  createGuestParticipant,
  displayKindOf,
  effectiveParticipantKind,
  ensureParticipant,
  memberOfClassroomSql,
  participantKindCaseSql,
} from "@socrates/classroom/services/members";
import { backfillTargets, liveAggregateOf, studentLiveStatusOf } from "@socrates/classroom/services/activity-live";
import { transcriptOfEventRows } from "@socrates/classroom/services/chat-transcripts";
import { seedFixture } from "../src/seed";
import {
  call,
  classroomWithActivity,
  cookieOf,
  createClassroom,
  dbThatFinishesBeforeParticipantInsert,
  dbThatResetsBeforeReportWrite,
  fakeEnv,
  field,
  joinGuest,
  rows,
  speak,
  startActivity,
  str,
  systemTopicId,
} from "./helpers";

let teacherCookie: string;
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
});

async function reportRow(activityId: string): Promise<{
  status: string;
  run_episode: number;
  started_at: string | null;
  failure_code: string | null;
  teacher_report: string | null;
  student_reports: string | null;
  progress: number;
  updated_at: string;
} | null> {
  return await one(
    env.DB,
    "SELECT status, run_episode, started_at, failure_code, teacher_report, student_reports, progress, updated_at FROM reports WHERE activity_id = $id",
    {
      id: activityId,
    },
  );
}

async function finishActivity(activityId: string, ip: string): Promise<void> {
  const finish = await call(`/api/activities/${activityId}/finish`, {
    method: "POST",
    headers: { Cookie: teacherCookie, "CF-Connecting-IP": ip },
  });
  expect(finish.status).toBe(202);
}

describe("expired launch recovery (#737)", () => {
  it("rejects an expired read from an older episode with the same reservation timestamp", async () => {
    const { activityId: id } = await classroomWithActivity(teacherCookie, "同時預約");
    const old = "2020-01-01T00:00:00.000Z";
    const activity = { id, finished_at: old };
    await run(env.DB, "UPDATE activities SET finished_at = $old WHERE id = $id", { id, old });
    await beginReportRun(env.DB, id, old);
    await beginReportRun(env.DB, id, old);
    const current = await reportRow(id);
    expect(current).toMatchObject({ status: "pending", run_episode: 2, updated_at: old });
    const stale = { run_episode: 1, updated_at: old };
    expect(await reclaimExpiredLaunch(env.DB, activity, stale, nowIso())).toBe(false);
    expect(await reportRow(id)).toEqual(current);
  });

  it("keeps newer reservations and workflows that started before cleanup", async () => {
    const { activityId: id } = await classroomWithActivity(teacherCookie, "回收競爭");
    const old = "2020-01-01T00:00:00.000Z";
    const activity = { id, finished_at: old };
    await run(env.DB, "UPDATE activities SET finished_at = $old WHERE id = $id", { id, old });
    await beginReportRun(env.DB, id, old);
    const first = { run_episode: 1, updated_at: old };
    expect(await reclaimExpiredLaunch(dbThatResetsBeforeReportWrite(env.DB, id), activity, first, nowIso())).toBe(
      false,
    );
    expect(await reportRow(id)).toMatchObject({ status: "pending", run_episode: 2 });
    const second = { run_episode: 2, updated_at: old };
    expect(await reclaimExpiredLaunch(env.DB, activity, second, nowIso())).toBe(false);
    await run(env.DB, "UPDATE reports SET updated_at = $old WHERE activity_id = $id", { id, old });
    await markReportGenerating(env.DB, id, 2, old);
    expect(await reclaimExpiredLaunch(env.DB, activity, second, nowIso())).toBe(false);
    expect(await reportRow(id)).toMatchObject({ status: "generating", run_episode: 2 });
  });
});

describe("reports.status transition table", () => {
  const legal = new Set([
    "none>pending",
    "pending>generating",
    "pending>ready",
    "pending>partial",
    "pending>failed",
    "pending>pending",
    "generating>generating",
    "generating>ready",
    "generating>partial",
    "generating>failed",
    "generating>pending",
    "partial>pending",
    "failed>pending",
  ]);

  it("classifies every (from, to) pair exactly once", () => {
    for (const from of [...REPORT_STATUSES, "none"] as const) {
      for (const to of REPORT_STATUSES) {
        expect(isReportStatusTransition(from, to), `${from}->${to}`).toBe(legal.has(`${from}>${to}`));
      }
    }
  });

  it("only ready, partial and failed are terminal", () => {
    for (const status of REPORT_STATUSES) {
      expect(isTerminalReportStatus(status)).toBe(status !== "pending" && status !== "generating");
    }
    expect(isTerminalReportStatus("none")).toBe(false);
    expect(isTerminalReportStatus("bogus")).toBe(false);
  });
});

describe("report store conditional writes", () => {
  const CAS_STUDENTS = {
    p1: {
      participantName: "小明",
      pseudonym: "學生1",
      analysis: null,
      indicators: null,
      engagement: null,
      violations: [],
      positions: [],
    },
  };
  it("beginReportRun inserts pending for a fresh activity and never resets a ready row", async () => {
    const fresh = await classroomWithActivity(teacherCookie, "報告狀態班 A");
    expect(await beginReportRun(env.DB, fresh.activityId, nowIso())).toEqual({ status: "reset", episode: 1 });
    expect(await reportRow(fresh.activityId)).toMatchObject({
      status: "pending",
      teacher_report: null,
      student_reports: null,
      run_episode: 1,
    });

    const ready = await classroomWithActivity(teacherCookie, "報告狀態班 B");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', '{"topicTitle":"t","classReport":null}', '{"p1":{}}', $at, $at)`,
      { id: ready.activityId, at: nowIso() },
    );
    const before = await reportRow(ready.activityId);
    expect(await beginReportRun(env.DB, ready.activityId, nowIso())).toEqual({ status: "already_ready" });
    expect(await reportRow(ready.activityId)).toEqual(before);
  });

  it("markReportGenerating flips only pending rows of the same episode and stamps started_at", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告狀態班 F");
    await beginReportRun(env.DB, created.activityId, nowIso());
    expect(await markReportGenerating(env.DB, created.activityId, 1, nowIso())).toBeUndefined();
    expect(await reportRow(created.activityId)).toMatchObject({ status: "generating", started_at: expect.any(String) });

    const stale = await classroomWithActivity(teacherCookie, "報告狀態班 G");
    await beginReportRun(env.DB, stale.activityId, nowIso());
    await markReportGenerating(env.DB, stale.activityId, 1, nowIso());
    await beginReportRun(env.DB, stale.activityId, nowIso());
    expect(await reportRow(stale.activityId)).toMatchObject({ status: "pending", run_episode: 2 });

    const superseded = await classroomWithActivity(teacherCookie, "報告狀態班 H");
    await beginReportRun(env.DB, superseded.activityId, nowIso());
    await markReportGenerating(env.DB, superseded.activityId, 1, nowIso());
    await markReportGenerating(env.DB, superseded.activityId, 9, nowIso());
    expect(await reportRow(superseded.activityId)).toMatchObject({ status: "generating", run_episode: 1 });
  });

  it("beginReportRetry restarts a failed row once and preserves running or readable reports", async () => {
    const failed = await classroomWithActivity(teacherCookie, "報告狀態班 I");
    expect(await beginReportRetry(env.DB, failed.activityId, nowIso())).toEqual({
      status: "unchanged",
      current: "none",
    });

    await beginReportRun(env.DB, failed.activityId, nowIso());
    await failPendingReport(env.DB, failed.activityId, 1, "generation_timeout", nowIso());
    expect(await beginReportRetry(env.DB, failed.activityId, nowIso())).toEqual({ status: "reset", episode: 2 });
    expect(await reportRow(failed.activityId)).toMatchObject({
      status: "pending",
      run_episode: 2,
      failure_code: null,
      teacher_report: null,
      student_reports: null,
    });
    expect(await beginReportRetry(env.DB, failed.activityId, nowIso())).toEqual({
      status: "unchanged",
      current: "pending",
    });

    await markReportGenerating(env.DB, failed.activityId, 2, nowIso());
    expect(await beginReportRetry(env.DB, failed.activityId, nowIso())).toEqual({
      status: "unchanged",
      current: "generating",
    });

    const partial = await classroomWithActivity(teacherCookie, "報告狀態班 J");
    await beginReportRun(env.DB, partial.activityId, nowIso());
    const data = { topicTitle: "t", students: CAS_STUDENTS };
    expect(await completeReport(env.DB, partial.activityId, 1, { kind: "partial" }, data, nowIso())).toBe(true);
    expect(await beginReportRetry(env.DB, partial.activityId, nowIso())).toEqual({
      status: "unchanged",
      current: "partial",
    });
    expect(await reportRow(partial.activityId)).toMatchObject({ status: "partial", run_episode: 1 });

    const ready = await classroomWithActivity(teacherCookie, "報告狀態班 K");
    await beginReportRun(env.DB, ready.activityId, nowIso());
    const classReport = { students: [], unstated: [], axes: [], emergentAxes: [], overview: ["o"] };
    expect(await completeReport(env.DB, ready.activityId, 1, { kind: "ready", classReport }, data, nowIso())).toBe(
      true,
    );
    expect(await beginReportRetry(env.DB, ready.activityId, nowIso())).toEqual({
      status: "unchanged",
      current: "ready",
    });
    expect(await reportRow(ready.activityId)).toMatchObject({ status: "ready", run_episode: 1 });
  });

  it("failPendingReport flips only pending rows of the same episode and clears their data", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告狀態班 C");
    await beginReportRun(env.DB, created.activityId, nowIso());
    await run(env.DB, "UPDATE reports SET student_reports = '{}' WHERE activity_id = $id", { id: created.activityId });
    expect(await failPendingReport(env.DB, created.activityId, 1, "generation_timeout", nowIso())).toBe(true);
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "failed",
      failure_code: "generation_timeout",
      teacher_report: null,
      student_reports: null,
    });
    expect(await failPendingReport(env.DB, created.activityId, 1, "generation_failed", nowIso())).toBe(false);
    expect(await reportRow(created.activityId)).toMatchObject({ status: "failed", failure_code: "generation_timeout" });
  });

  it("completeReport writes envelope-wrapped JSON and only over pending", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告狀態班 D");
    const classReport = { students: [], unstated: [], axes: [], emergentAxes: [], overview: ["o"] };
    const students = {
      p1: {
        participantName: "小明",
        pseudonym: "學生1",
        analysis: null,
        indicators: null,
        engagement: null,
        violations: [],
        positions: [],
      },
    };
    expect(
      await completeReport(
        env.DB,
        created.activityId,
        1,
        { kind: "ready", classReport },
        { topicTitle: "t", students },
        nowIso(),
      ),
    ).toBe(false);
    expect(await reportRow(created.activityId)).toBeNull();

    await beginReportRun(env.DB, created.activityId, nowIso());
    expect(
      await completeReport(
        env.DB,
        created.activityId,
        1,
        { kind: "ready", classReport },
        { topicTitle: "t", students },
        nowIso(),
      ),
    ).toBe(true);
    const readyRow = await reportRow(created.activityId);
    expect(readyRow).toMatchObject({ status: "ready" });
    expect(JSON.parse(readyRow?.teacher_report ?? "{}")).toEqual({ v: 2, data: { topicTitle: "t", classReport } });
    expect(JSON.parse(readyRow?.student_reports ?? "{}")).toEqual({ v: 1, data: students });

    expect(
      await completeReport(env.DB, created.activityId, 1, { kind: "partial" }, { topicTitle: "t", students }, nowIso()),
    ).toBe(false);
    expect((await reportRow(created.activityId))?.status).toBe("ready");
    expect(await failPendingReport(env.DB, created.activityId, 1, "generation_failed", nowIso())).toBe(false);
    expect(await beginReportRun(env.DB, created.activityId, nowIso())).toEqual({ status: "already_ready" });
    expect(await reportRow(created.activityId)).toEqual(readyRow);

    const rerun = await classroomWithActivity(teacherCookie, "報告狀態班 E");
    expect(await beginReportRun(env.DB, rerun.activityId, nowIso())).toEqual({ status: "reset", episode: 1 });
    expect(await failPendingReport(env.DB, rerun.activityId, 1, "generation_failed", nowIso())).toBe(true);
    expect(await reportRow(rerun.activityId)).toMatchObject({ status: "failed", failure_code: "generation_failed" });
    expect(await beginReportRun(env.DB, rerun.activityId, nowIso())).toEqual({ status: "reset", episode: 2 });
    expect(await reportRow(rerun.activityId)).toMatchObject({ status: "pending", failure_code: null });
    expect(
      await completeReport(env.DB, rerun.activityId, 2, { kind: "partial" }, { topicTitle: "t", students }, nowIso()),
    ).toBe(true);
    const partialRow = await reportRow(rerun.activityId);
    expect(partialRow).toMatchObject({ status: "partial" });
    expect(JSON.parse(partialRow?.student_reports ?? "{}")).toEqual({ v: 1, data: students });
    expect(JSON.parse(partialRow?.teacher_report ?? "{}")).toEqual({
      v: 2,
      data: { topicTitle: "t", classReport: null },
    });
  });

  it("a stale episode loses the D1 CAS even after a rerun resets status back to pending", async () => {
    const created = await classroomWithActivity(teacherCookie, "集數CAS班");
    expect(await beginReportRun(env.DB, created.activityId, nowIso())).toEqual({ status: "reset", episode: 1 });

    const stale = {
      kind: "ready" as const,
      classReport: { students: [], unstated: [], axes: [], emergentAxes: [], overview: ["o"] },
    };
    expect(
      await completeReport(
        dbThatResetsBeforeReportWrite(env.DB, created.activityId),
        created.activityId,
        1,
        stale,
        { topicTitle: "t", students: CAS_STUDENTS },
        nowIso(),
      ),
    ).toBe(false);
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "pending",
      run_episode: 2,
      teacher_report: null,
      student_reports: null,
    });

    expect(await failPendingReport(env.DB, created.activityId, 1, "generation_failed", nowIso())).toBe(false);
    expect(await reportRow(created.activityId)).toMatchObject({ status: "pending", run_episode: 2 });

    expect(
      await completeReport(env.DB, created.activityId, 2, stale, { topicTitle: "t", students: CAS_STUDENTS }, nowIso()),
    ).toBe(true);
    expect(await reportRow(created.activityId)).toMatchObject({ status: "ready", run_episode: 2 });
  });
});

describe("report retry recovery (#672)", () => {
  async function finishedActivity(name: string) {
    const { activityId } = await classroomWithActivity(teacherCookie, name);
    await run(env.DB, "UPDATE activities SET finished_at = $at WHERE id = $id", { id: activityId, at: nowIso() });
    return activityId;
  }

  it.each([
    { state: "missing", stored: null },
    { state: "failed", stored: null },
    { state: "corrupt ready", stored: { status: "ready", teacher: '{"nope":1}', students: "{}" } },
    {
      state: "corrupt partial",
      stored: { status: "partial", teacher: '{"topicTitle":"t","classReport":null}', students: '{"p":{}}' },
    },
    { state: "missing columns", stored: { status: "ready", teacher: null, students: null } },
  ])("launches one Workflow for concurrent retries with a $state report", async ({ state, stored }) => {
    const activityId = await finishedActivity(`併發重試 ${state}`);
    if (state === "failed") {
      await beginReportRun(env.DB, activityId, nowIso());
      await failPendingReport(env.DB, activityId, 1, "generation_failed", nowIso());
    }
    if (stored) {
      await run(
        env.DB,
        `INSERT INTO reports (activity_id, status, run_episode, teacher_report, student_reports, created_at, updated_at)
         VALUES ($id, $status, 1, $teacher, $students, $at, $at)`,
        { id: activityId, ...stored, at: nowIso() },
      );
    }
    const starts: number[] = [];
    const deps = {
      ...env,
      REPORT_WORKFLOW: {
        create: async ({ params }: { params: ReportWorkflowParams }) => {
          starts.push(params.episode);
        },
      },
    };
    const results = await Promise.all(Array.from({ length: 3 }, () => retryReport(deps, { activityId })));
    const episode = state === "missing" ? 1 : 2;
    expect(results.sort((a, b) => a.localeCompare(b))).toEqual(["generating", "generating", "started"]);
    expect(await retryReport(deps, { activityId })).toBe("generating");
    expect(starts).toEqual([episode]);
    expect(await reportRow(activityId)).toMatchObject({
      status: "pending",
      run_episode: episode,
      failure_code: null,
      teacher_report: null,
      student_reports: null,
    });
  });

  it.each(["ready", "partial"])("preserves a readable %s report on retry", async (status) => {
    const activityId = await finishedActivity(`保留報告 ${status}`);
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, $status, 1, '{"topicTitle":"t","classReport":null}', '{}', $at, $at)`,
      { id: activityId, status, at: nowIso() },
    );
    const before = await reportRow(activityId);
    const deps = {
      ...env,
      REPORT_WORKFLOW: {
        create: async () => {
          throw new Error("unexpected launch");
        },
      },
    };
    expect(await retryReport(deps, { activityId })).toBe(status);
    expect(await reportRow(activityId)).toEqual(before);
  });

  it.each(["teacher repair", "student repair", "newer episode"])(
    "preserves a competing %s after decoding corruption",
    async (change) => {
      const activityId = await finishedActivity(`重試競爭 ${change}`);
      const at = nowIso();
      const validTeacher = '{"topicTitle":"t","classReport":null}';
      const invalidTeacher = '{"nope":1}';
      await run(
        env.DB,
        `INSERT INTO reports (activity_id, status, run_episode, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', 1, $teacher, $students, $at, $at)`,
        {
          id: activityId,
          at,
          teacher: change === "student repair" ? validTeacher : invalidTeacher,
          students: change === "student repair" ? null : "{}",
        },
      );
      const teacher = change === "newer episode" ? invalidTeacher : validTeacher;
      const episode = change === "newer episode" ? 2 : 1;
      const db = new Proxy(env.DB, {
        get(target, key) {
          if (key === "prepare") return target.prepare.bind(target);
          if (key !== "batch") return Reflect.get(target, key);
          return async (statements: D1PreparedStatement[]) => {
            await run(
              target,
              "UPDATE reports SET teacher_report = $teacher, student_reports = '{}', run_episode = $episode WHERE activity_id = $id",
              {
                teacher,
                episode,
                id: activityId,
              },
            );
            return target.batch(statements);
          };
        },
      });
      expect(await beginReportRetry(db, activityId, nowIso())).toEqual({ status: "unchanged", current: "ready" });
      expect(await reportRow(activityId)).toMatchObject({
        status: "ready",
        run_episode: episode,
        teacher_report: teacher,
        student_reports: "{}",
        updated_at: at,
      });
    },
  );

  it("allows another retry after Workflow creation fails on both initial launch and retry", async () => {
    const activityId = await finishedActivity("啟動失敗");
    const starts: number[] = [];
    const deps = {
      ...env,
      REPORT_WORKFLOW: {
        create: async ({ params }: { params: ReportWorkflowParams }) => {
          starts.push(params.episode);
          if (starts.length < 3) throw new Error("simulated rejection");
        },
      },
    };
    await expect(startReport(deps, { activityId })).rejects.toThrow();
    expect(await reportRow(activityId)).toMatchObject({
      status: "failed",
      failure_code: "generation_failed",
      run_episode: 1,
    });
    await expect(retryReport(deps, { activityId })).rejects.toThrow();
    expect(await reportRow(activityId)).toMatchObject({ status: "failed", run_episode: 2 });
    expect(await retryReport(deps, { activityId })).toBe("started");
    expect(await reportRow(activityId)).toMatchObject({ status: "pending", run_episode: 3, failure_code: null });
    expect(starts).toEqual([1, 2, 3]);
  });

  it("stops a delayed Workflow for an episode already marked failed", async () => {
    const activityId = await finishedActivity("延遲啟動");
    await beginReportRun(env.DB, activityId, nowIso());
    await failPendingReport(env.DB, activityId, 1, "generation_failed", nowIso());
    const id = `${activityId}-1`;
    await using late = await introspectWorkflowInstance(env.REPORT_WORKFLOW, id);
    await env.REPORT_WORKFLOW.create({ id, params: { activityId, episode: 1 } });
    await late.waitForStatus("errored");
    expect(await reportRow(activityId)).toMatchObject({ status: "failed", run_episode: 1, started_at: null });
  }, 30_000);

  it("preserves a running Workflow when its create acknowledgement is lost", async () => {
    const activityId = await finishedActivity("啟動回應遺失");
    const deps = {
      ...env,
      REPORT_WORKFLOW: {
        create: async ({ params }: { params: ReportWorkflowParams }) => {
          await markReportGenerating(env.DB, activityId, params.episode, nowIso());
          throw new Error("ack lost");
        },
      },
    };
    expect(await startReport(deps, { activityId })).toBe("started");
    expect(await reportRow(activityId)).toMatchObject({ status: "generating", run_episode: 1 });
    expect(await retryReport(deps, { activityId })).toBe("generating");
  });

  it("does not fail a newer pending episode when an earlier launch rejects", async () => {
    const activityId = await finishedActivity("舊的啟動失敗");
    const deps = {
      ...env,
      REPORT_WORKFLOW: {
        create: async () => {
          await beginReportRun(env.DB, activityId, nowIso());
          throw new Error("superseded launch");
        },
      },
    };
    await startReport(deps, { activityId });
    expect(await reportRow(activityId)).toMatchObject({ status: "pending", run_episode: 2, failure_code: null });
  });
});

describe("report run lifecycle: D1-owned episode + ReportWorkflow", () => {
  it("student steps retry transient failures with exponential backoff while paid generation and progress stay single-shot", () => {
    const config = reportStepConfig();
    expect(config.retries?.limit).toBe(0);
    expect(reportStepConfig("progress").retries?.limit).toBe(0);
    expect(reportStepConfig("finalize").retries?.limit).toBeGreaterThan(0);
    const student = reportStepConfig("student");
    expect(student.retries?.limit).toBe(gatewayConfig.report.studentStepAttempts - 1);
    expect(student.retries?.limit).toBeGreaterThan(0);
    expect(student.retries?.delay).toBe(gatewayConfig.report.studentStepBackoffMs);
    expect(student.retries?.backoff).toBe("exponential");
    expect(student.timeout).toBe(config.timeout);
    expect(config.timeout).toBeGreaterThan(gatewayConfig.report.stepTimeoutMs + gatewayConfig.report.cleanupGraceMs);
  });

  it("rolls a begun report out of pending when REPORT_WORKFLOW.create throws (never stuck pending)", async () => {
    const created = await classroomWithActivity(teacherCookie, "建立失敗班");
    const failingEnv = fakeEnv({
      DB: env.DB,
      REPORT_WORKFLOW: {
        create: async (): Promise<unknown> => {
          throw new Error("workflow_create_unavailable");
        },
      },
    });
    await expect(startReport(failingEnv, { activityId: created.activityId })).rejects.toThrow("report_launch_failed");
    expect(await reportRow(created.activityId)).toMatchObject({ status: "failed", run_episode: 1 });
    expect(await failPendingReport(env.DB, created.activityId, 1, "generation_failed", nowIso())).toBe(false);
  });

  it("a persistently timing-out student step exhausts retries and fails the report", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告逾時班");
    const guest = await joinGuest(created.code, "逾時學生");
    await speak(`${created.activityId}:${guest.participantId}`, guest.cookie, "I value contracts over sentiment");
    const id = `${created.activityId}-1`;
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, id);
    await workflow.modify(async (modifier) => {
      await modifier.forceStepTimeout({ name: `analyses:${guest.participantId}` });
      await modifier.disableRetryDelays();
    });
    await startReport(env, { activityId: created.activityId });
    await workflow.waitForStatus("errored");
    expect(await reportRow(created.activityId)).toMatchObject({ status: "failed", run_episode: 1 });
  });

  it("retries a transient failure on a non-paid setup step without failing the report", async () => {
    const created = await classroomWithActivity(teacherCookie, "前置重試班");
    const id = `${created.activityId}-1`;
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, id);
    await workflow.modify(async (modifier) => {
      await modifier.mockStepError({ name: "load-context" }, new Error("transient_d1"), 1);
      await modifier.disableRetryDelays();
    });
    await startReport(env, { activityId: created.activityId });
    await workflow.waitForStatus("complete");
    expect(await reportRow(created.activityId)).toMatchObject({ status: "ready", run_episode: 1 });
  });

  it("a class-report timeout is terminal failed rather than a partial report", async () => {
    const created = await classroomWithActivity(teacherCookie, "班級報告逾時班");
    const guest = await joinGuest(created.code, "報告學生");
    await speak(`${created.activityId}:${guest.participantId}`, guest.cookie, "I value contracts over sentiment");
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, `${created.activityId}-1`);
    await workflow.modify(async (modifier) => {
      await modifier.forceStepTimeout({ name: "class-report" }, 1);
      await modifier.disableRetryDelays();
    });
    await startReport(env, { activityId: created.activityId });
    await workflow.waitForStatus("errored");
    expect(await reportRow(created.activityId)).toMatchObject({ status: "failed", run_episode: 1 });
  });

  it("retries a transient upstream failure on one student step without losing checkpoints or failing the report", async () => {
    const created = await classroomWithActivity(teacherCookie, "逐生報告班");
    const first = await joinGuest(created.code, "First");
    const second = await joinGuest(created.code, "Second");
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, `${created.activityId}-1`);
    await workflow.modify(async (modifier) => {
      await modifier.mockStepResult(
        { name: "load-context" },
        {
          activity: { title: "topic", statement: "statement" },
          participants: [
            { id: first.participantId, display_name: "First" },
            { id: second.participantId, display_name: "Second" },
          ],
          teacherId: null,
          lang: "zh",
          batchSize: 1,
        },
      );
      await modifier.mockStepResult(
        { name: "transcripts:0" },
        {
          [first.participantId]: { messages: [{ role: "user", turn: 1, text: "argument" }], turns: 1, violations: [] },
        },
      );
      await modifier.mockStepResult(
        { name: "transcripts:1" },
        {
          [second.participantId]: { messages: [{ role: "user", turn: 1, text: "argument" }], turns: 1, violations: [] },
        },
      );
      await modifier.mockStepError(
        { name: `analyses:${second.participantId}` },
        new Error("report_model_request_failed"),
        1,
      );
      await modifier.disableRetryDelays();
    });
    await startReport(env, { activityId: created.activityId });
    await workflow.waitForStatus("complete");
    expect(await workflow.waitForStepResult({ name: `analyses:${second.participantId}` })).toMatchObject({
      stated: expect.any(Boolean),
    });
    expect(await reportRow(created.activityId)).toMatchObject({ status: "ready", run_episode: 1 });
  });

  it("fails the report only after a student step exhausts every retry", async () => {
    const created = await classroomWithActivity(teacherCookie, "逐生失敗班");
    const first = await joinGuest(created.code, "First");
    const second = await joinGuest(created.code, "Second");
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, `${created.activityId}-1`);
    await workflow.modify(async (modifier) => {
      await modifier.mockStepResult(
        { name: "load-context" },
        {
          activity: { title: "topic", statement: "statement" },
          participants: [
            { id: first.participantId, display_name: "First" },
            { id: second.participantId, display_name: "Second" },
          ],
          teacherId: null,
          lang: "zh",
          batchSize: 1,
        },
      );
      await modifier.mockStepResult(
        { name: "transcripts:0" },
        {
          [first.participantId]: { messages: [{ role: "user", turn: 1, text: "argument" }], turns: 1, violations: [] },
        },
      );
      await modifier.mockStepResult(
        { name: "transcripts:1" },
        {
          [second.participantId]: { messages: [{ role: "user", turn: 1, text: "argument" }], turns: 1, violations: [] },
        },
      );
      await modifier.mockStepError(
        { name: `analyses:${second.participantId}` },
        new Error("persistent_upstream_error"),
      );
      await modifier.disableRetryDelays();
    });
    await startReport(env, { activityId: created.activityId });
    await workflow.waitForStatus("errored");
    expect(await workflow.waitForStepResult({ name: `analyses:${first.participantId}` })).toMatchObject({
      stated: expect.any(Boolean),
    });
    expect(await reportRow(created.activityId)).toMatchObject({ status: "failed", run_episode: 1 });
  });

  it("launches each report with an absolute deadline in the workflow parameters", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告預算班");
    const scheduled: ReportWorkflowParams[] = [];
    const before = Date.now();
    await startReport(
      {
        ...env,
        REPORT_WORKFLOW: {
          create: async ({ params }) => {
            scheduled.push(params);
          },
        },
      },
      { activityId: created.activityId },
    );
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0]).toMatchObject({ activityId: created.activityId, episode: 1 });
    expect(scheduled[0]?.deadlineAt).toBeGreaterThanOrEqual(before + 1_800_000);
    expect(scheduled[0]?.deadlineAt).toBeLessThanOrEqual(Date.now() + 1_800_000);
  });

  it("an expired report deadline fails before another generation step starts", async () => {
    const created = await classroomWithActivity(teacherCookie, "報告期限班");
    await beginReportRun(env.DB, created.activityId, nowIso());
    const id = `${created.activityId}-1`;
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, id);
    await env.REPORT_WORKFLOW.create({
      id,
      params: { activityId: created.activityId, episode: 1, deadlineAt: Date.now() - 1 },
    });
    await workflow.waitForStatus("errored");
    expect(await reportRow(created.activityId)).toMatchObject({ status: "failed", run_episode: 1, started_at: null });
  });

  it("persists completed checkpoint results after the generation deadline without starting more work", async () => {
    const created = await classroomWithActivity(teacherCookie, "已完成報告保存班");
    const guest = await joinGuest(created.code, "Cached student");
    const analysis = { stated: false, doing: { text: "completed analysis", turns: [1] } };
    const indicator = { level: 0, turns: [], evidence: "none" };
    await beginReportRun(env.DB, created.activityId, nowIso());
    const id = `${created.activityId}-1`;
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, id);
    await workflow.modify(async (modifier) => {
      await modifier.mockStepResult({ name: "verify-current" }, true);
      await modifier.mockStepResult({ name: "mark-generating" }, true);
      await modifier.mockStepResult(
        { name: "load-context" },
        {
          activity: { title: "topic", statement: "statement" },
          participants: [{ id: guest.participantId, display_name: "Cached student" }],
          teacherId: null,
          lang: "zh",
          batchSize: 1,
        },
      );
      await modifier.mockStepResult(
        { name: "transcripts:0" },
        {
          [guest.participantId]: { messages: [{ role: "user", turn: 1, text: "argument" }], turns: 1, violations: [] },
        },
      );
      await modifier.mockStepResult({ name: "pseudonyms" }, { [guest.participantId]: "Student1" });
      await modifier.mockStepResult({ name: `analyses:${guest.participantId}` }, analysis);
      await modifier.mockStepResult(
        { name: `indicators:${guest.participantId}` },
        { c1: indicator, c2: indicator, s1: indicator, s2: indicator, a1: indicator, a2: indicator },
      );
      await modifier.mockStepResult(
        { name: `engagement:${guest.participantId}` },
        { substance: indicator, uptake: indicator, focus: indicator },
      );
      await modifier.mockStepResult(
        { name: "class-report" },
        { students: [], unstated: [], axes: [], emergentAxes: [], overview: ["completed report"] },
      );
      await modifier.mockStepError({ name: "persist" }, new Error("temporary_write_failure"), 1);
      await modifier.disableRetryDelays();
    });
    await env.REPORT_WORKFLOW.create({
      id,
      params: { activityId: created.activityId, episode: 1, deadlineAt: Date.now() - 1 },
    });
    await workflow.waitForStatus("complete");
    const saved = await reportRow(created.activityId);
    expect(saved).toMatchObject({ status: "ready", run_episode: 1, started_at: null });
    expect(JSON.parse(saved?.teacher_report ?? "{}")).toMatchObject({
      v: 2,
      data: { classReport: { overview: ["completed report"], emergentAxes: [] } },
    });
    expect(JSON.parse(saved?.student_reports ?? "{}")).toMatchObject({
      v: 1,
      data: { [guest.participantId]: { analysis } },
    });
  });

  it("keeps the report when the 25 percent progress write fails (#435)", async () => {
    const { activityId, code } = await classroomWithActivity(teacherCookie, "報告進度寫入");
    const guest = await joinGuest(code, "Progress student");
    await speak(`${activityId}:${guest.participantId}`, guest.cookie, "I value contracts over sentiment");
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, `${activityId}-1`);
    await workflow.modify(async (modifier) => {
      await modifier.disableRetryDelays();
    });
    await run(
      env.DB,
      `CREATE TRIGGER block_progress BEFORE UPDATE OF progress ON reports
       WHEN NEW.status = 'generating' AND NEW.progress = 25
       BEGIN SELECT RAISE(ABORT, 'injected progress-only write failure'); END`,
    );
    try {
      await startReport(env, { activityId });
      await expect
        .poll(async () => (await reportRow(activityId))?.status, { timeout: 30_000 })
        .toSatisfy((status: string | undefined) => status === "failed" || status === "ready" || status === "partial");
      expect(await reportRow(activityId)).toMatchObject({ status: "ready", teacher_report: expect.any(String) });
      await workflow.waitForStatus("complete");
    } finally {
      await run(env.DB, "DROP TRIGGER block_progress");
    }
  }, 45_000);

  it("never writes 100 percent progress while the report is generating (#435)", async () => {
    const { activityId, code } = await classroomWithActivity(teacherCookie, "報告進度上限");
    const guest = await joinGuest(code, "Progress cap");
    await speak(`${activityId}:${guest.participantId}`, guest.cookie, "I value contracts over sentiment");
    await run(
      env.DB,
      `CREATE TABLE progress_hundred_writes (at TEXT NOT NULL);
       CREATE TRIGGER forbid_progress_100 AFTER UPDATE OF progress ON reports
       WHEN NEW.progress = 100 AND NEW.status = 'generating'
       BEGIN INSERT INTO progress_hundred_writes (at) VALUES (datetime('now')); END`,
    );
    try {
      await startReport(env, { activityId });
      await expect
        .poll(async () => (await reportRow(activityId))?.status, { timeout: 30_000 })
        .toSatisfy((status: string | undefined) => status === "ready" || status === "partial");
      expect(await reportRow(activityId)).toMatchObject({ status: "ready", progress: 0 });
      expect(await one(env.DB, "SELECT COUNT(*) AS n FROM progress_hundred_writes")).toMatchObject({ n: 0 });
    } finally {
      await run(env.DB, "DROP TRIGGER forbid_progress_100");
      await run(env.DB, "DROP TABLE progress_hundred_writes");
    }
  }, 45_000);

  it("continues after a native progress timeout and still runs the remaining judgments", async () => {
    const { activityId, code } = await classroomWithActivity(teacherCookie, "進度逾時班");
    const guest = await joinGuest(code, "Progress timeout");
    await speak(`${activityId}:${guest.participantId}`, guest.cookie, "I value contracts over sentiment");
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, `${activityId}-1`);
    await workflow.modify(async (modifier) => {
      await modifier.forceStepTimeout({ name: "progress:analyses:0" });
      await modifier.disableRetryDelays();
    });
    await startReport(env, { activityId });
    await workflow.waitForStatus("complete");
    expect(await reportRow(activityId)).toMatchObject({ status: "ready", teacher_report: expect.any(String) });
    expect(await workflow.waitForStepResult({ name: `engagement:${guest.participantId}` })).toBeDefined();
  }, 30_000);

  it("marks a report failed when persistence exhausts its retries", async () => {
    const { activityId } = await classroomWithActivity(teacherCookie, "報告無法儲存");
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, `${activityId}-1`);
    await workflow.modify(async (modifier) => {
      await modifier.mockStepError({ name: "persist" }, new Error("persist_failed"));
      await modifier.disableRetryDelays();
    });
    await startReport(env, { activityId });
    await workflow.waitForStatus("errored");
    expect(await reportRow(activityId)).toMatchObject({ status: "failed", teacher_report: null });
  }, 30_000);

  it("terminates the previous workflow instance when starting a newer report episode", async () => {
    const created = await classroomWithActivity(teacherCookie, "取代終止班");
    const terminated: string[] = [];
    const createdIds: string[] = [];
    const workflowStub = {
      create: async ({ id }: { id: string; params: ReportWorkflowParams }) => {
        createdIds.push(id);
      },
      get: async (id: string) => ({
        terminate: async () => {
          terminated.push(id);
        },
      }),
    };
    await startReport({ ...env, REPORT_WORKFLOW: workflowStub }, { activityId: created.activityId });
    await startReport({ ...env, REPORT_WORKFLOW: workflowStub }, { activityId: created.activityId });
    expect(createdIds).toEqual([`${created.activityId}-1`, `${created.activityId}-2`]);
    expect(terminated).toEqual([`${created.activityId}-1`]);

    const createdAfterTerminateError: string[] = [];
    await startReport(
      {
        ...env,
        REPORT_WORKFLOW: {
          create: async ({ id }: { id: string; params: ReportWorkflowParams }) => {
            createdAfterTerminateError.push(id);
          },
          get: async () => ({
            terminate: async () => {
              throw new Error("already_terminated");
            },
          }),
        },
      },
      { activityId: created.activityId },
    );
    expect(createdAfterTerminateError).toEqual([`${created.activityId}-3`]);
  });

  it("a superseded run stops before starting another paid generation step", async () => {
    const created = await classroomWithActivity(teacherCookie, "取代止損班");
    const guest = await joinGuest(created.code, "Superseded student");
    await beginReportRun(env.DB, created.activityId, nowIso());
    await beginReportRun(env.DB, created.activityId, nowIso());
    const id = `${created.activityId}-1`;
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, id);
    await workflow.modify(async (modifier) => {
      await modifier.mockStepResult({ name: "verify-current" }, true);
      await modifier.mockStepResult({ name: "mark-generating" }, true);
      await modifier.mockStepResult(
        { name: "load-context" },
        {
          activity: { title: "topic", statement: "statement" },
          participants: [{ id: guest.participantId, display_name: "Superseded student" }],
          teacherId: null,
          lang: "zh",
          batchSize: 1,
        },
      );
      await modifier.mockStepResult(
        { name: "transcripts:0" },
        {
          [guest.participantId]: { messages: [{ role: "user", turn: 1, text: "argument" }], turns: 1, violations: [] },
        },
      );
      await modifier.mockStepResult({ name: "pseudonyms" }, { [guest.participantId]: "Student1" });
      await modifier.mockStepResult({ name: "persist" }, true);
      await modifier.disableRetryDelays();
    });
    await env.REPORT_WORKFLOW.create({
      id,
      params: { activityId: created.activityId, episode: 1, deadlineAt: Date.now() + 1_800_000 },
    });
    await workflow.waitForStatus("errored");
    expect(await reportRow(created.activityId)).toMatchObject({ status: "pending", run_episode: 2 });
  });

  it("a superseded run fails its persist step instead of completing silently", async () => {
    const created = await classroomWithActivity(teacherCookie, "取代寫入班");
    const guest = await joinGuest(created.code, "Superseded persist student");
    const analysis = { stated: false, doing: { text: "completed analysis", turns: [1] } };
    const indicator = { level: 0, turns: [], evidence: "none" };
    await beginReportRun(env.DB, created.activityId, nowIso());
    await beginReportRun(env.DB, created.activityId, nowIso());
    const id = `${created.activityId}-1`;
    await using workflow = await introspectWorkflowInstance(env.REPORT_WORKFLOW, id);
    await workflow.modify(async (modifier) => {
      await modifier.mockStepResult({ name: "verify-current" }, true);
      await modifier.mockStepResult({ name: "mark-generating" }, true);
      await modifier.mockStepResult(
        { name: "load-context" },
        {
          activity: { title: "topic", statement: "statement" },
          participants: [{ id: guest.participantId, display_name: "Superseded persist student" }],
          teacherId: null,
          lang: "zh",
          batchSize: 1,
        },
      );
      await modifier.mockStepResult(
        { name: "transcripts:0" },
        {
          [guest.participantId]: { messages: [{ role: "user", turn: 1, text: "argument" }], turns: 1, violations: [] },
        },
      );
      await modifier.mockStepResult({ name: "pseudonyms" }, { [guest.participantId]: "Student1" });
      await modifier.mockStepResult({ name: `analyses:${guest.participantId}` }, analysis);
      await modifier.mockStepResult(
        { name: `indicators:${guest.participantId}` },
        { c1: indicator, c2: indicator, s1: indicator, s2: indicator, a1: indicator, a2: indicator },
      );
      await modifier.mockStepResult(
        { name: `engagement:${guest.participantId}` },
        { substance: indicator, uptake: indicator, focus: indicator },
      );
      await modifier.mockStepResult(
        { name: "class-report" },
        { students: [], unstated: [], axes: [], emergentAxes: [], overview: ["completed report"] },
      );
      await modifier.disableRetryDelays();
    });
    await env.REPORT_WORKFLOW.create({
      id,
      params: { activityId: created.activityId, episode: 1, deadlineAt: Date.now() + 1_800_000 },
    });
    await workflow.waitForStatus("errored");
    expect(await reportRow(created.activityId)).toMatchObject({ status: "pending", run_episode: 2 });
  });

  it("startReport stamps run_episode 1 and the run lands ready; a ready report is terminal", async () => {
    const created = await classroomWithActivity(teacherCookie, "重跑班");
    expect(await startReport(env, { activityId: created.activityId })).toBe("started");
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "pending",
      teacher_report: null,
      student_reports: null,
      run_episode: 1,
    });
    await expect.poll(async () => (await reportRow(created.activityId))?.status, { timeout: 30_000 }).toBe("ready");
    const ready = await reportRow(created.activityId);

    expect(await startReport(env, { activityId: created.activityId })).toBe("ready");
    expect(await reportRow(created.activityId)).toEqual(ready);
  }, 60_000);

  it("startReport on a ready report returns ready and leaves the row untouched", async () => {
    const created = await classroomWithActivity(teacherCookie, "重跑就緒班");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, teacher_report, student_reports, created_at, updated_at)
       VALUES ($id, 'ready', '{"topicTitle":"t","classReport":null}', '{}', $at, $at)`,
      { id: created.activityId, at: nowIso() },
    );
    const before = await reportRow(created.activityId);
    expect(await startReport(env, { activityId: created.activityId })).toBe("ready");
    expect(await reportRow(created.activityId)).toEqual(before);
  });

  it("rerunning from failed resets to pending and regenerates to ready", async () => {
    const created = await classroomWithActivity(teacherCookie, "重跑失敗班");
    await run(
      env.DB,
      `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at) VALUES ($id, 'failed', 1, $at, $at)`,
      { id: created.activityId, at: nowIso() },
    );
    expect(await startReport(env, { activityId: created.activityId })).toBe("started");
    expect(await reportRow(created.activityId)).toMatchObject({
      status: "pending",
      run_episode: 2,
      teacher_report: null,
      student_reports: null,
    });
    await expect.poll(async () => (await reportRow(created.activityId))?.status, { timeout: 30_000 }).toBe("ready");
  }, 60_000);

  it("the axes plan ships with the run: the regenerated report uses the teacher's axes first", async () => {
    const created = await classroomWithActivity(teacherCookie, "axesPlanClass");
    const guest = await joinGuest(created.code, "axesGuest");
    await speak(`${created.activityId}:${guest.participantId}`, guest.cookie, "I value contracts over sentiment");
    expect(
      await startReport(env, {
        activityId: created.activityId,
        axes: { count: 1, teacher: [{ name: "New teacher axis", left: "a", right: "b" }] },
      }),
    ).toBe("started");
    await expect.poll(async () => (await reportRow(created.activityId))?.status, { timeout: 90_000 }).toBe("ready");
    const row = await one<{ teacher_report: string | null }>(
      env.DB,
      "SELECT teacher_report FROM reports WHERE activity_id = $id",
      { id: created.activityId },
    );
    const parsed: unknown = JSON.parse(row?.teacher_report ?? "null");
    const teacherReport = z
      .object({
        data: z.object({
          classReport: z
            .object({
              axes: z.array(z.object({ name: z.string() })),
              emergentAxes: z.array(z.object({ name: z.string() })),
            })
            .nullable(),
        }),
      })
      .nullable()
      .catch(null)
      .parse(parsed);
    expect(teacherReport?.data.classReport?.axes.map((axis) => axis.name)).toEqual(["New teacher axis"]);
    expect(teacherReport?.data.classReport?.emergentAxes.map((axis) => axis.name)).toEqual(["浮現1"]);
  }, 120_000);
});

describe("participant kind rules share one source", () => {
  it("effectiveParticipantKind: a classroom member is always a member", () => {
    expect(effectiveParticipantKind("member", true)).toBe("member");
    expect(effectiveParticipantKind("member", false)).toBe("member");
    expect(effectiveParticipantKind("guest", true)).toBe("member");
    expect(effectiveParticipantKind("guest", false)).toBe("guest");
  });

  it("displayKindOf maps teacher rows to the member display kind", () => {
    expect(displayKindOf("member")).toBe("member");
    expect(displayKindOf("guest")).toBe("guest");
    expect(displayKindOf("teacher")).toBe("member");
  });

  it("the SQL kind case renders the same rule the TS helper encodes", () => {
    expect(participantKindCaseSql(memberOfClassroomSql("e.classroom_id", "$uid"), "$kind")).toBe(
      "CASE WHEN $kind = 'member' OR EXISTS (SELECT 1 FROM members m WHERE m.classroom_id = e.classroom_id AND m.user_id = $uid) THEN 'member' ELSE 'guest' END",
    );
  });
});

describe("join/finish race: finished activities never gain participants", () => {
  async function participantCount(activityId: string): Promise<number> {
    const row = await one<{ n: number }>(
      env.DB,
      "SELECT COUNT(*) AS n FROM activity_participants WHERE activity_id = $aid",
      {
        aid: activityId,
      },
    );
    return row?.n ?? 0;
  }

  it("ensureParticipant and createGuestParticipant refuse a finished activity", async () => {
    const created = await classroomWithActivity(teacherCookie, "遲到班");
    await finishActivity(created.activityId, "203.0.113.12");
    await expect(
      ensureParticipant(env.DB, created.activityId, { id: "u_fx_student_c", name: "陳志豪" }, nowIso()),
    ).rejects.toMatchObject({ code: "activity_finished" });
    await expect(createGuestParticipant(env.DB, created.activityId, "遲到訪客", nowIso())).rejects.toMatchObject({
      code: "activity_finished",
    });
    expect(await participantCount(created.activityId)).toBe(0);
  });

  it("a finish committing between the guard reads and the insert still blocks rostering", async () => {
    const created = await classroomWithActivity(teacherCookie, "交錯班");
    await expect(
      ensureParticipant(
        dbThatFinishesBeforeParticipantInsert(env.DB, created.activityId),
        created.activityId,
        { id: "u_fx_student_c", name: "陳志豪" },
        nowIso(),
      ),
    ).rejects.toBeInstanceOf(ApiError);
    expect(await participantCount(created.activityId)).toBe(0);
    expect(
      (
        await one<{ finished_at: string | null }>(env.DB, "SELECT finished_at FROM activities WHERE id = $id", {
          id: created.activityId,
        })
      )?.finished_at,
    ).not.toBeNull();

    const guestRace = await classroomWithActivity(teacherCookie, "訪客交錯班");
    await expect(
      createGuestParticipant(
        dbThatFinishesBeforeParticipantInsert(env.DB, guestRace.activityId),
        guestRace.activityId,
        "交錯訪客",
        nowIso(),
      ),
    ).rejects.toMatchObject({ code: "activity_finished" });
    expect(await participantCount(guestRace.activityId)).toBe(0);
  });

  it("concurrent join and finish roster nobody after the finish commits", async () => {
    for (const round of [0, 1, 2]) {
      const created = await classroomWithActivity(teacherCookie, `併發班 ${round}`);
      const join = call("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: created.code, name: `併發訪客 ${round}`, tosAccepted: true }),
      });
      const finish = finishActivity(created.activityId, `203.0.113.2${round}`);
      const [joinResponse] = await Promise.all([join, finish]);
      expect([200, 409]).toContain(joinResponse.status);
      const row = await one<{ joined_at: string | null; finished_at: string | null }>(
        env.DB,
        `SELECT p.joined_at, a.finished_at FROM activities a
         LEFT JOIN activity_participants p ON p.activity_id = a.id
         WHERE a.id = $id`,
        { id: created.activityId },
      );
      expect(row?.finished_at).not.toBeNull();
      if (row?.joined_at) {
        expect(joinResponse.status).toBe(200);
        expect(row.joined_at <= (row.finished_at ?? "")).toBe(true);
      } else {
        expect(joinResponse.status).toBe(409);
        expect(str(await joinResponse.json(), "code")).toBe("activity_finished");
      }
    }
  }, 45_000);

  it("classroom invites refuse to redeem against a finished activity", async () => {
    const created = await classroomWithActivity(teacherCookie, "班級邀請收攤班");
    const invite = await call(`/api/classrooms/${created.classroomId}/invites`, {
      method: "POST",
      headers: { Cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "activity_guest", activityId: created.activityId }),
    });
    expect(invite.status).toBe(201);
    const token = str(await invite.json(), "token");
    await finishActivity(created.activityId, "203.0.113.30");
    const join = await call(`/api/classroom-invites/${token}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "收攤訪客", tosAccepted: true }),
    });
    expect(join.status).toBe(409);
    expect(str(await join.json(), "code")).toBe("activity_finished");
  });
});

describe("activity-live single status derivation", () => {
  const NOW = 1_800_000_000_000;

  it("studentLiveStatusOf: unknown, not_started, active and idle from one rule", () => {
    expect(studentLiveStatusOf(null, null, null, NOW, 5)).toBe("unknown");
    expect(studentLiveStatusOf(0, null, null, NOW, 5)).toBe("not_started");
    expect(studentLiveStatusOf(3, NOW - 60_000, null, NOW, 2)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 120_000, null, NOW, 2)).toBe("idle");
    expect(studentLiveStatusOf(3, null, null, NOW, 5)).toBe("unknown");
  });

  it("studentLiveStatusOf: the threshold comes from the activity's configured minutes", () => {
    expect(studentLiveStatusOf(3, NOW - 180_000, null, NOW, 5)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 300_000, null, NOW, 5)).toBe("idle");
    expect(studentLiveStatusOf(3, NOW - 59_999, null, NOW, 1)).toBe("active");
    expect(studentLiveStatusOf(3, NOW - 60_000, null, NOW, 1)).toBe("idle");
  });

  it("studentLiveStatusOf: a concluded discussion wins over every other state", () => {
    expect(studentLiveStatusOf(3, NOW - 60_000, NOW - 1_000, NOW, 5)).toBe("concluded");
    expect(studentLiveStatusOf(3, NOW - 600_000, NOW - 500_000, NOW, 1)).toBe("concluded");
    expect(studentLiveStatusOf(null, null, NOW - 1_000, NOW, 120)).toBe("concluded");
  });

  it("liveAggregateOf: rounds, last-active, latest flag per type and latest tone", () => {
    const event = (
      entryId: number,
      kind: string,
      extra: Record<string, unknown> = {},
    ): Parameters<typeof liveAggregateOf>[0][number] => ({
      participant_id: "p1",
      entry_id: entryId,
      kind,
      role: null,
      emotion: null,
      violation_type: null,
      mode: null,
      occurred_at: 0,
      ...extra,
    });
    const aggregate = liveAggregateOf([
      event(1, "message", { role: "user", occurred_at: 1_000 }),
      event(2, "emotion", { emotion: "happy", occurred_at: 1_050 }),
      event(3, "message", { role: "assistant" }),
      event(4, "violation", { violation_type: "profanity", occurred_at: 1_200 }),
      event(5, "violation", { violation_type: "profanity", occurred_at: 1_250 }),
      event(6, "violation", { violation_type: "harassment_hate", occurred_at: 1_300 }),
      event(7, "message", { role: "user", occurred_at: 1_400 }),
      event(8, "emotion", { emotion: "confused", occurred_at: 1_450 }),
    ]);
    expect(aggregate).toEqual({
      rounds: 2,
      lastActiveAt: 1_400,
      concludedAt: null,
      conclusionProposed: false,
      mode: "probing",
      tone: "confused",
      flags: [
        { id: "5", type: "profanity" },
        { id: "6", type: "harassment_hate" },
      ],
    });
    expect(liveAggregateOf([])).toEqual({
      rounds: 0,
      lastActiveAt: null,
      concludedAt: null,
      conclusionProposed: false,
      flags: [],
      tone: null,
      mode: null,
    });
  });

  it("liveAggregateOf: a proposal alone never counts as concluded, and the proposal flag never goes back", () => {
    const event = (
      entryId: number,
      kind: string,
      extra: Record<string, unknown> = {},
    ): Parameters<typeof liveAggregateOf>[0][number] => ({
      participant_id: "p1",
      entry_id: entryId,
      kind,
      role: null,
      emotion: null,
      violation_type: null,
      mode: null,
      occurred_at: 0,
      ...extra,
    });
    const proposed = liveAggregateOf([
      event(1, "message", { role: "user", occurred_at: 1_000 }),
      event(2, "conclusion_proposed", { occurred_at: 1_100 }),
      event(3, "message", { role: "user", occurred_at: 1_200 }),
    ]);
    expect(proposed).toMatchObject({ rounds: 2, concludedAt: null, conclusionProposed: true });
    const concluded = liveAggregateOf([
      event(5, "concluded", { occurred_at: 5_000 }),
      event(2, "conclusion_proposed", { occurred_at: 1_100 }),
      event(1, "message", { role: "user", occurred_at: 1_000 }),
      event(6, "concluded", { occurred_at: 9_000 }),
    ]);
    expect(concluded).toMatchObject({ rounds: 1, concludedAt: 5_000, conclusionProposed: true });
  });

  it("liveAggregateOf: latest flag and last-active are decided by entry id and time, not row order", () => {
    const event = (
      entryId: number,
      kind: string,
      extra: Record<string, unknown> = {},
    ): Parameters<typeof liveAggregateOf>[0][number] => ({
      participant_id: "p1",
      entry_id: entryId,
      kind,
      role: null,
      emotion: null,
      violation_type: null,
      mode: null,
      occurred_at: 0,
      ...extra,
    });
    const scrambled = [
      event(6, "message", { role: "user", occurred_at: 1_400 }),
      event(4, "violation", { violation_type: "profanity", occurred_at: 1_200 }),
      event(1, "message", { role: "user", occurred_at: 1_000 }),
      event(5, "violation", { violation_type: "harassment_hate", occurred_at: 1_300 }),
      event(2, "violation", { violation_type: "profanity", occurred_at: 1_100 }),
      event(3, "message", { role: "assistant" }),
    ];
    expect(liveAggregateOf(scrambled)).toEqual({
      rounds: 2,
      lastActiveAt: 1_400,
      concludedAt: null,
      conclusionProposed: false,
      flags: [
        { id: "4", type: "profanity" },
        { id: "5", type: "harassment_hate" },
      ],
      tone: null,
      mode: "probing",
    });
  });

  it("liveAggregateOf: upcasts legacy math/coding/other labels to off_topic", () => {
    const event = (
      entryId: number,
      kind: string,
      extra: Record<string, unknown> = {},
    ): Parameters<typeof liveAggregateOf>[0][number] => ({
      participant_id: "p1",
      entry_id: entryId,
      kind,
      role: null,
      emotion: null,
      violation_type: null,
      mode: null,
      occurred_at: 0,
      ...extra,
    });
    expect(
      liveAggregateOf([
        event(4, "violation", { violation_type: "coding" }),
        event(5, "violation", { violation_type: "math" }),
        event(6, "violation", { violation_type: "other" }),
      ]).flags,
    ).toEqual([{ id: "6", type: "off_topic" }]);
  });

  it("transcriptOfEventRows rebuilds messages and violations in entry order", () => {
    const row = (
      kind: string,
      extra: Record<string, unknown>,
    ): Parameters<typeof transcriptOfEventRows>[0][number] => ({
      participant_id: "p1",
      kind,
      turn: 1,
      role: null,
      text: null,
      violation_type: null,
      excerpt: null,
      ...extra,
    });
    const transcript = transcriptOfEventRows([
      row("message", { role: "user", text: "怎麼證明我存在", turn: 1 }),
      row("violation", { violation_type: "coding", excerpt: "寫作業", turn: 1 }),
      row("message", { role: "assistant", text: "先問你自己", turn: 1 }),
      row("emotion", { emotion: "confused", turn: 1 }),
    ]);
    expect(transcript.messages).toEqual([
      { role: "user", turn: 1, text: "怎麼證明我存在" },
      { role: "assistant", turn: 1, text: "先問你自己" },
    ]);
    expect(transcript.violations).toEqual([{ turn: 1, type: "off_topic", excerpt: "寫作業" }]);
  });

  it("backfillTargets rotates across buckets and eventually covers every unknown", () => {
    const student = (id: string): StudentLive => ({
      id,
      name: id,
      kind: "member",
      status: "unknown",
      rounds: null,
      lastActiveAt: null,
      concludedAt: null,
      conclusionProposed: false,
      flags: null,
      tone: null,
      mode: null,
    });
    for (const [size, limit] of [
      [6, 4],
      [9, 6],
      [10, 8],
      [3, 8],
      [1, 8],
    ] as const) {
      const pending = Array.from({ length: size }, (_, index) => student(`s${index}`));
      const seen = new Set<string>();
      for (let bucket = 0; bucket < size; bucket++) {
        for (const target of backfillTargets(pending, bucket, limit)) seen.add(target.id);
      }
      expect(seen.size, `size=${size} limit=${limit}`).toBe(size);
    }
    expect(backfillTargets([student("a")], 0, 0)).toEqual([]);
    expect(backfillTargets([], 3, 8)).toEqual([]);
  });
});

describe("activity live snapshot over the read model (#534)", () => {
  it("a missing checkpoint reads unknown on legacy activities and not_started on fresh ones", async () => {
    const created = await classroomWithActivity(teacherCookie, "新舊界線班");
    const legacyGuest = await joinGuest(created.code, "舊界訪客");
    const fresh = await classroomWithActivity(teacherCookie, "全新活動班");
    const freshGuest = await joinGuest(fresh.code, "新界訪客");
    await run(env.DB, "UPDATE activities SET live_projection_legacy = 1 WHERE id = $aid", { aid: created.activityId });

    const students = rows(
      field(
        await (await call(`/api/activities/${created.activityId}/live`, { headers: { Cookie: teacherCookie } })).json(),
        "students",
      ),
    );
    expect(students).toContainEqual({
      id: legacyGuest.participantId,
      name: "舊界訪客",
      kind: "guest",
      status: "unknown",
      rounds: null,
      lastActiveAt: null,
      concludedAt: null,
      conclusionProposed: false,
      flags: null,
      tone: null,
      mode: null,
    });
    expect(
      rows(
        field(
          await (await call(`/api/activities/${fresh.activityId}/live`, { headers: { Cookie: teacherCookie } })).json(),
          "students",
        ),
      ),
    ).toContainEqual({
      id: freshGuest.participantId,
      name: "新界訪客",
      kind: "guest",
      status: "not_started",
      rounds: 0,
      lastActiveAt: null,
      concludedAt: null,
      conclusionProposed: false,
      flags: [],
      tone: null,
      mode: null,
    });
  });

  it("projected events drive the status: not_started until a turn, then active, flags carried", async () => {
    const created = await classroomWithActivity(teacherCookie, "投影驅動班");
    const guest = await joinGuest(created.code, "無時間訪客");
    const at = 1_700_000_000_000;
    await batch(env.DB, [
      {
        sql: `INSERT INTO chat_projection_checkpoints (activity_id, participant_id, last_entry_id, updated_at)
              VALUES ($aid, $pid, 3, $at)`,
        params: { aid: created.activityId, pid: guest.participantId, at },
      },
      {
        sql: `INSERT INTO chat_turn_events
              (activity_id, participant_id, entry_id, event_version, kind, turn, role, text, occurred_at)
              VALUES ($aid, $pid, 1, 1, 'message', 1, 'user', '我看契約重於人情', $at)`,
        params: { aid: created.activityId, pid: guest.participantId, at },
      },
      {
        sql: `INSERT INTO chat_turn_events
              (activity_id, participant_id, entry_id, event_version, kind, turn, violation_type, excerpt, occurred_at)
              VALUES ($aid, $pid, 2, 1, 'violation', 1, 'coding', '寫作業', $at)`,
        params: { aid: created.activityId, pid: guest.participantId, at },
      },
      {
        sql: `INSERT INTO chat_turn_events
              (activity_id, participant_id, entry_id, event_version, kind, turn, emotion, occurred_at)
              VALUES ($aid, $pid, 3, 1, 'emotion', 1, 'confused', $at)`,
        params: { aid: created.activityId, pid: guest.participantId, at },
      },
    ]);

    const students = rows(
      field(
        await (await call(`/api/activities/${created.activityId}/live`, { headers: { Cookie: teacherCookie } })).json(),
        "students",
      ),
    );
    expect(students).toContainEqual({
      id: guest.participantId,
      name: "無時間訪客",
      kind: "guest",
      status: "idle",
      rounds: 1,
      lastActiveAt: new Date(at).toISOString(),
      concludedAt: null,
      conclusionProposed: false,
      flags: [{ id: "2", type: "off_topic" }],
      tone: "confused",
      mode: "probing",
    });
  });
});

describe("activity idle threshold integration (#982)", () => {
  it("stores, exposes, updates, validates, and locks the idle threshold after finish", async () => {
    const classroom = await createClassroom(teacherCookie, "閒置門檻班");
    const topicId = await systemTopicId(teacherCookie);
    const started = await startActivity(teacherCookie, classroom.classroomId, topicId, "live", 12);
    expect(started.idleTimeoutMinutes).toBe(12);

    const info = await call(`/api/activities/${started.activityId}`, { headers: { Cookie: teacherCookie } });
    expect(field(await info.json(), "idleTimeoutMinutes")).toBe(12);

    const rooms = rows(await (await call("/api/classrooms", { headers: { Cookie: teacherCookie } })).json());
    const room = rooms.find((entry) => str(entry, "id") === classroom.classroomId);
    const current = field(room, "currentActivities");
    expect(
      Array.isArray(current) ? current.find((entry) => str(entry, "activityId") === started.activityId) : undefined,
    ).toMatchObject({ idleTimeoutMinutes: 12 });

    const historyPage = await (
      await call(`/api/classrooms/${classroom.classroomId}/activities`, { headers: { Cookie: teacherCookie } })
    ).json();
    const history = field(historyPage, "items");
    expect(
      Array.isArray(history) ? history.find((entry) => str(entry, "id") === started.activityId) : undefined,
    ).toMatchObject({ idleTimeoutMinutes: 12 });

    const set = (body: unknown, cookie?: string, method = "PUT") =>
      call(`/api/activities/${started.activityId}/idle-timeout`, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify(body),
      });

    const updated = await set({ idleTimeoutMinutes: 45 }, teacherCookie);
    expect(updated.status).toBe(200);
    expect(await updated.json()).toEqual({ idleTimeoutMinutes: 45 });

    const updatedInfo = await call(`/api/activities/${started.activityId}`, {
      headers: { Cookie: teacherCookie },
    });
    expect(updatedInfo.status).toBe(200);
    expect(field(await updatedInfo.json(), "idleTimeoutMinutes")).toBe(45);

    expect((await set({ idleTimeoutMinutes: 0 }, teacherCookie)).status).toBe(422);
    expect((await set({ idleTimeoutMinutes: 121 }, teacherCookie)).status).toBe(422);
    expect((await set({ idleTimeoutMinutes: 7 })).status).toBe(401);

    await finishActivity(started.activityId, "203.0.113.55");
    const finished = await set({ idleTimeoutMinutes: 30 }, teacherCookie);
    expect(finished.status).toBe(409);
    expect(str(await finished.json(), "code")).toBe("activity_finished");
  });
});
