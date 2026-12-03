import type { ClassReport } from "@socrates/contract";
import { type Db, one, run } from "@socrates/lib";

export const REPORT_STATUSES = ["pending", "ready", "partial", "failed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type ReportStatusOrNone = ReportStatus | "none";

export type ReportOutcome = { kind: "ready"; classReport: ClassReport } | { kind: "partial" };

export type ReportRunBegin = { status: "reset"; episode: number } | { status: "already_ready" };

const LEGAL_REPORT_TRANSITIONS: Record<ReportStatusOrNone, readonly ReportStatus[]> = {
  none: ["pending"],
  pending: ["ready", "partial", "failed", "pending"],
  ready: [],
  partial: ["pending"],
  failed: ["pending"],
};

export function isReportStatusTransition(from: ReportStatusOrNone, to: ReportStatus): boolean {
  return LEGAL_REPORT_TRANSITIONS[from].includes(to);
}

export function isTerminalReportStatus(status: string): status is Exclude<ReportStatus, "pending"> {
  return status === "ready" || status === "partial" || status === "failed";
}

// Opens a run in one atomic statement: the episode lives in D1 alone (no DO
// storage mirror), so a rerun always monotonically supersedes the previous one
// and the "DO episode ahead of D1" crash-window class cannot exist. Every
// completion still guards on the episode, so a superseded run loses its CAS
// even after a rerun resets status to pending.
export async function beginReportRun(db: Db, activityId: string, at: string): Promise<ReportRunBegin> {
  const row = await one<{ run_episode: number }>(
    db,
    `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
     VALUES ($id, 'pending', 1, $at, $at)
     ON CONFLICT(activity_id) DO UPDATE SET
       status = 'pending', run_episode = reports.run_episode + 1, teacher_report = NULL, student_reports = NULL, updated_at = $at
     WHERE reports.status <> 'ready'
     RETURNING run_episode`,
    { id: activityId, at },
  );
  if (row) return { status: "reset", episode: row.run_episode };
  return { status: "already_ready" };
}

export async function failPendingReport(db: Db, activityId: string, episode: number, at: string): Promise<boolean> {
  const written = await run(
    db,
    `UPDATE reports SET status = 'failed', teacher_report = NULL, student_reports = NULL, updated_at = $at
     WHERE activity_id = $id AND status = 'pending' AND run_episode = $episode`,
    { id: activityId, episode, at },
  );
  return (written.meta.changes ?? 0) > 0;
}

export interface CompletedReportData {
  topicTitle: string;
  students: string;
}

export async function completeReport(
  db: Db,
  activityId: string,
  episode: number,
  outcome: ReportOutcome,
  data: CompletedReportData,
  at: string,
): Promise<boolean> {
  const teacher = JSON.stringify({
    topicTitle: data.topicTitle,
    classReport: outcome.kind === "ready" ? outcome.classReport : null,
  });
  const written = await run(
    db,
    `UPDATE reports SET status = $status, teacher_report = $teacher, student_reports = $students, updated_at = $at
     WHERE activity_id = $id AND status = 'pending' AND run_episode = $episode`,
    { id: activityId, episode, status: outcome.kind, teacher, students: data.students, at },
  );
  return (written.meta.changes ?? 0) > 0;
}
