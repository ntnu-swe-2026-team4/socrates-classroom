import {
  type ClassReport,
  type ReportFailureCode,
  type ReportRunningStage,
  StoredStudentReportsCodec,
  StoredTeacherReportCodec,
  type StoredStudentReports,
  type StoredTeacherReport,
} from "@socrates/contract";
import { z } from "zod";
import { type Db, batch, one, run } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";

export const REPORT_STATUSES = ["generating", "pending", "ready", "partial", "failed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type ReportStatusOrNone = ReportStatus | "none";

export type ReportOutcome = { kind: "ready"; classReport: ClassReport } | { kind: "partial" };

export type ReportRunBegin = { status: "reset"; episode: number } | { status: "already_ready" };

export type ReportRetryBegin =
  { status: "reset"; episode: number } | { status: "unchanged"; current: ReportStatusOrNone };

export function reportProgressOf(done: number, total: number): number {
  if (total <= 0 || done <= 0) return 0;
  if (done >= total) return 100;
  return Math.min(99, Math.round((done / total) * 100));
}

export async function advanceReportProgress(
  db: Db,
  activityId: string,
  episode: number,
  done: number,
  total: number,
): Promise<void> {
  await run(
    db,
    `UPDATE reports SET progress = $progress
     WHERE activity_id = $id AND run_episode = $episode AND status = 'generating' AND progress < $progress`,
    { id: activityId, episode, progress: reportProgressOf(done, total) },
  );
}

const LEGAL_REPORT_TRANSITIONS: Record<ReportStatusOrNone, readonly ReportStatus[]> = {
  none: ["pending"],
  pending: ["generating", "ready", "partial", "failed", "pending"],
  generating: ["ready", "partial", "failed", "pending", "generating"],
  ready: [],
  partial: ["pending"],
  failed: ["pending"],
};

export async function setReportStage(
  db: Db,
  activityId: string,
  episode: number,
  stage: ReportRunningStage,
  at: string,
): Promise<void> {
  await run(
    db,
    `UPDATE reports SET stage = $stage, updated_at = $at
     WHERE activity_id = $id AND run_episode = $episode AND status = 'generating'`,
    { id: activityId, episode, stage, at },
  );
}

export async function markReportGenerating(db: Db, activityId: string, episode: number, at: string): Promise<void> {
  await run(
    db,
    `UPDATE reports SET status = 'generating', stage = 'preparing', started_at = COALESCE(started_at, $at)
     WHERE activity_id = $id AND run_episode = $episode AND status IN ('pending', 'generating')`,
    { id: activityId, episode, at },
  );
}

export function isReportStatusTransition(from: ReportStatusOrNone, to: ReportStatus): boolean {
  return LEGAL_REPORT_TRANSITIONS[from].includes(to);
}

export function isTerminalReportStatus(status: string): status is Exclude<ReportStatus, "pending" | "generating"> {
  return status === "ready" || status === "partial" || status === "failed";
}

export interface CompletedReportData {
  topicTitle: string;
  students: StoredStudentReports;
}

export function reportLaunchExpired(finishedAt: string | null, reservedAt: string | null, at: string): boolean {
  if (!finishedAt) return false;
  const since = Math.max(Date.parse(finishedAt), Date.parse(reservedAt ?? finishedAt));
  return Date.parse(at) - since >= gatewayConfig.report.runTimeoutMs;
}

export async function reclaimExpiredLaunch(
  db: Db,
  activity: { id: string; finished_at: string | null },
  reservation: { run_episode: number; updated_at: string } | null,
  at: string,
): Promise<boolean> {
  if (!reportLaunchExpired(activity.finished_at, reservation?.updated_at ?? null, at)) return false;
  if (!reservation) return true;
  const result = await run(
    db,
    `UPDATE reports SET status = 'failed', failure_code = 'generation_failed', progress = 0, stage = NULL, updated_at = $at
     WHERE activity_id = $id AND status = 'pending' AND run_episode = $episode AND updated_at = $reserved`,
    { id: activity.id, episode: reservation.run_episode, reserved: reservation.updated_at, at },
  );
  return (result.meta.changes ?? 0) > 0;
}

interface StoredReportColumns {
  teacher_report: string | null;
  student_reports: string | null;
}

function storedReport<T>(raw: string | null, codec: z.ZodCodec<z.ZodType, z.ZodType<T>>): T | undefined {
  if (raw === null) return undefined;
  try {
    const parsed = codec.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function storedReportsOf(row: StoredReportColumns): {
  teacher: StoredTeacherReport | undefined;
  students: StoredStudentReports | undefined;
} {
  return {
    teacher: storedReport(row.teacher_report, StoredTeacherReportCodec),
    students: storedReport(row.student_reports, StoredStudentReportsCodec),
  };
}

export async function beginReportRun(db: Db, activityId: string, at: string): Promise<ReportRunBegin> {
  const row = await one<{ run_episode: number }>(
    db,
    `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
     VALUES ($id, 'pending', 1, $at, $at)
     ON CONFLICT(activity_id) DO UPDATE SET
       status = 'pending', run_episode = reports.run_episode + 1, started_at = NULL, teacher_report = NULL, student_reports = NULL, failure_code = NULL, progress = 0, stage = NULL, updated_at = $at
     WHERE reports.status <> 'ready'
     RETURNING run_episode`,
    { id: activityId, at },
  );
  if (row) return { status: "reset", episode: row.run_episode };
  return { status: "already_ready" };
}

export async function beginReportRetry(db: Db, activityId: string, at: string): Promise<ReportRetryBegin> {
  const terminal = await one<
    StoredReportColumns & { status: "ready" | "partial"; run_episode: number; updated_at: string }
  >(
    db,
    `SELECT status, run_episode, updated_at, teacher_report, student_reports FROM reports
     WHERE activity_id = $id AND status IN ('ready', 'partial')`,
    { id: activityId },
  );
  if (terminal) {
    const { teacher, students } = storedReportsOf(terminal);
    if (teacher !== undefined && students !== undefined) return { status: "unchanged", current: terminal.status };
  }
  const params = {
    id: activityId,
    at,
    corruptStatus: terminal?.status ?? null,
    episode: terminal?.run_episode ?? null,
    observedAt: terminal?.updated_at ?? null,
    observedTeacher: terminal?.teacher_report ?? null,
    observedStudents: terminal?.student_reports ?? null,
  };
  const [reset, created, current] = await batch<{ status: ReportStatus; run_episode: number }>(db, [
    {
      sql: `UPDATE reports SET status = 'pending', run_episode = run_episode + 1, started_at = NULL,
            teacher_report = NULL, student_reports = NULL, failure_code = NULL, progress = 0, stage = NULL, updated_at = $at
            WHERE activity_id = $id AND ((status = 'failed' AND $corruptStatus IS NULL) OR
              (status = $corruptStatus AND run_episode = $episode AND updated_at = $observedAt
               AND teacher_report IS $observedTeacher AND student_reports IS $observedStudents))`,
      params,
    },
    {
      sql: `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
            SELECT id, 'pending', 1, $at, $at FROM activities WHERE id = $id AND finished_at IS NOT NULL
            ON CONFLICT(activity_id) DO NOTHING`,
      params,
    },
    {
      sql: "SELECT status, run_episode FROM reports WHERE activity_id = $id",
      params,
    },
  ]);
  const row = current?.results[0];
  if (row && (reset?.meta.changes || created?.meta.changes)) return { status: "reset", episode: row.run_episode };
  return { status: "unchanged", current: row?.status ?? "none" };
}

export async function failReportLaunch(db: Db, activityId: string, episode: number, at: string): Promise<boolean> {
  const written = await run(
    db,
    `UPDATE reports SET status = 'failed', failure_code = 'generation_failed', teacher_report = NULL, student_reports = NULL, progress = 0, stage = NULL, updated_at = $at
     WHERE activity_id = $id AND status = 'pending' AND run_episode = $episode`,
    { id: activityId, episode, at },
  );
  return (written.meta.changes ?? 0) > 0;
}

export async function failPendingReport(
  db: Db,
  activityId: string,
  episode: number,
  failureCode: Exclude<ReportFailureCode, "corrupted_report">,
  at: string,
): Promise<boolean> {
  const written = await run(
    db,
    `UPDATE reports SET status = 'failed', failure_code = $code, teacher_report = NULL, student_reports = NULL, progress = 0, stage = NULL, updated_at = $at
     WHERE activity_id = $id AND status IN ('pending', 'generating') AND run_episode = $episode`,
    { id: activityId, episode, code: failureCode, at },
  );
  return (written.meta.changes ?? 0) > 0;
}

export async function completeReport(
  db: Db,
  activityId: string,
  episode: number,
  outcome: ReportOutcome,
  data: CompletedReportData,
  at: string,
): Promise<boolean> {
  const classReport = outcome.kind === "ready" ? outcome.classReport : null;
  const teacher = JSON.stringify(z.encode(StoredTeacherReportCodec, { topicTitle: data.topicTitle, classReport }));
  const students = JSON.stringify(z.encode(StoredStudentReportsCodec, data.students));
  const written = await run(
    db,
    `UPDATE reports SET status = $status, teacher_report = $teacher, student_reports = $students, progress = 0, stage = NULL, updated_at = $at
     WHERE activity_id = $id AND status IN ('pending', 'generating') AND run_episode = $episode`,
    { id: activityId, episode, status: outcome.kind, teacher, students, at },
  );
  return (written.meta.changes ?? 0) > 0;
}
