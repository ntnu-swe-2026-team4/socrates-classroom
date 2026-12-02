import type { ClassReport } from "@socrates/contract";
import { type Db, one, run } from "@socrates/lib";

export const REPORT_STATUSES = ["pending", "ready", "partial", "failed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export type ReportStatusOrNone = ReportStatus | "none";

export type ReportOutcome = { kind: "ready"; classReport: ClassReport } | { kind: "partial" };

export type ReportReset = "reset" | "already_ready";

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

// Every write stamps the run's episode, and every completion guards on it, so a
// superseded run loses its D1 CAS even after a rerun resets status to pending.
export async function resetReport(db: Db, activityId: string, episode: number, at: string): Promise<ReportReset> {
  const written = await run(
    db,
    `INSERT INTO reports (activity_id, status, run_episode, created_at, updated_at)
     VALUES ($id, 'pending', $episode, $at, $at)
     ON CONFLICT(activity_id) DO UPDATE SET
       status = 'pending', run_episode = $episode, teacher_report = NULL, student_reports = NULL, updated_at = $at
     WHERE reports.status <> 'ready'`,
    { id: activityId, episode, at },
  );
  if ((written.meta.changes ?? 0) > 0) return "reset";
  const row = await one<{ status: string }>(db, "SELECT status FROM reports WHERE activity_id = $id", {
    id: activityId,
  });
  return row?.status === "ready" ? "already_ready" : "reset";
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
