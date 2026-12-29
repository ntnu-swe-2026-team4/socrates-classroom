import {
  type SoloReportContent,
  SoloReportContentSchema,
  type SoloReportDraft,
  SoloReportDraftSchema,
} from "@socrates/contract";
import { type Db, one, run } from "@socrates/lib";
import { gatewayConfig } from "@socrates/gateway/gateway/config.gen";

export type SoloReportStatus = "pending" | "generating" | "ready" | "failed";

export type SoloReportRecord =
  | { status: "pending" | "generating"; draft?: SoloReportDraft }
  | { status: "ready"; content: SoloReportContent }
  | { status: "failed"; failureCode: string };

export type SoloReportBegin = { status: "started"; episode: number } | { status: "unchanged" };

export async function beginSoloReport(db: Db, threadId: string, at: string): Promise<SoloReportBegin> {
  const staleBefore = new Date(Date.parse(at) - gatewayConfig.report.runTimeoutMs).toISOString();
  const row = await one<{ run_episode: number }>(
    db,
    `INSERT INTO solo_reports (thread_id, status, run_episode, created_at, updated_at)
     VALUES ($id, 'pending', 1, $at, $at)
     ON CONFLICT(thread_id) DO UPDATE SET
       status = 'pending', run_episode = solo_reports.run_episode + 1, content = NULL, failure_code = NULL, updated_at = $at
     WHERE solo_reports.status = 'failed'
       OR (solo_reports.status IN ('pending', 'generating') AND solo_reports.updated_at <= $staleBefore)
     RETURNING run_episode`,
    { id: threadId, at, staleBefore },
  );
  return row ? { status: "started", episode: row.run_episode } : { status: "unchanged" };
}

export async function markSoloReportGenerating(
  db: Db,
  threadId: string,
  episode: number,
  at: string,
): Promise<boolean> {
  const written = await run(
    db,
    `UPDATE solo_reports SET status = 'generating', updated_at = $at
     WHERE thread_id = $id AND run_episode = $episode AND status IN ('pending', 'generating')`,
    { id: threadId, episode, at },
  );
  return (written.meta.changes ?? 0) > 0;
}

export async function saveSoloReportDraft(
  db: Db,
  threadId: string,
  episode: number,
  draft: SoloReportDraft,
): Promise<void> {
  await run(
    db,
    `UPDATE solo_reports SET content = $content
     WHERE thread_id = $id AND run_episode = $episode AND status = 'generating'`,
    { id: threadId, episode, content: JSON.stringify(SoloReportDraftSchema.parse(draft)) },
  );
}

export async function completeSoloReport(
  db: Db,
  threadId: string,
  episode: number,
  content: SoloReportContent,
  at: string,
): Promise<boolean> {
  const written = await run(
    db,
    `UPDATE solo_reports SET status = 'ready', content = $content, updated_at = $at
     WHERE thread_id = $id AND run_episode = $episode AND status IN ('pending', 'generating')`,
    { id: threadId, episode, content: JSON.stringify(SoloReportContentSchema.parse(content)), at },
  );
  return (written.meta.changes ?? 0) > 0;
}

export async function failSoloReport(
  db: Db,
  threadId: string,
  episode: number,
  failureCode: string,
  at: string,
): Promise<boolean> {
  const written = await run(
    db,
    `UPDATE solo_reports SET status = 'failed', failure_code = $code, updated_at = $at
     WHERE thread_id = $id AND run_episode = $episode AND status IN ('pending', 'generating')`,
    { id: threadId, episode, code: failureCode, at },
  );
  return (written.meta.changes ?? 0) > 0;
}

function draftOf(raw: string | null): SoloReportDraft | undefined {
  if (raw === null) return undefined;
  try {
    return SoloReportDraftSchema.safeParse(JSON.parse(raw)).data;
  } catch {
    return undefined;
  }
}

function contentOf(raw: string | null): SoloReportContent | undefined {
  if (raw === null) return undefined;
  try {
    return SoloReportContentSchema.safeParse(JSON.parse(raw)).data;
  } catch {
    return undefined;
  }
}

export async function findSoloReport(db: Db, threadId: string): Promise<SoloReportRecord | null> {
  const row = await one<{ status: SoloReportStatus; content: string | null; failure_code: string | null }>(
    db,
    "SELECT status, content, failure_code FROM solo_reports WHERE thread_id = $id",
    { id: threadId },
  );
  if (!row) return null;
  if (row.status === "failed") return { status: "failed", failureCode: row.failure_code ?? "generation_failed" };
  if (row.status !== "ready") {
    const draft = draftOf(row.content);
    return draft ? { status: row.status, draft } : { status: row.status };
  }
  const content = contentOf(row.content);
  return content ? { status: "ready", content } : { status: "failed", failureCode: "corrupted_report" };
}
