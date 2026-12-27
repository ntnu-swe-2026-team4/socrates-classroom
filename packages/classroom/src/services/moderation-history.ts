import type { ModerationNames } from "@socrates/contract";
import { all, fail, one } from "@socrates/lib";

export type HistoryWindow = { userId: string; start: string; end: string };

export async function reportParticipant(db: D1Database, aid: string, participantId: string, actor: string) {
  const row = await one<{
    cid: string;
    teacherId: string;
    mode: string;
    start: string;
    end: string | null;
    participant: string | null;
    userId: string | null;
  }>(
    db,
    `SELECT a.classroom_id AS cid, c.teacher_id AS teacherId, a.mode, a.created_at AS start, a.finished_at AS end,
            p.id AS participant, p.user_id AS userId
     FROM activities a JOIN classrooms c ON c.id = a.classroom_id
     LEFT JOIN activity_participants p ON p.activity_id = a.id AND p.id = $participantId
       AND p.kind IN ('member','guest') AND p.user_id IS NOT c.teacher_id
     WHERE a.id = $aid`,
    { aid, participantId },
  );
  if (!row) fail(404, "not_found");
  if (row.teacherId !== actor) fail(403, "forbidden");
  const { cid, start, end, userId } = row;
  if (row.mode !== "live" || !row.participant || !end || !(Date.parse(start) < Date.parse(end))) {
    return { kind: "unavailable" as const };
  }
  if (!userId) return { kind: "no_account" as const };
  return { kind: "records" as const, cid, window: { userId, start, end } };
}

export async function moderationPage<Row extends { id: string }, Decision>(
  db: D1Database,
  table: "classroom_mutes" | "classroom_bans",
  columns: string,
  record: (row: Row) => Decision,
  cid: string,
  before?: string,
  window?: HistoryWindow,
) {
  const where = window
    ? `classroom_id = $cid AND user_id = $userId AND created_at < $end
       AND (revoked_at IS NULL OR (revoked_at > $start AND revoked_at > created_at))
       ${table === "classroom_mutes" ? "AND expires_at > $start" : ""}`
    : "classroom_id = $cid";
  const params = { cid, ...window };
  const cursor = before
    ? await one<{ created_at: string }>(db, `SELECT created_at FROM ${table} WHERE id = $before AND ${where}`, {
        ...params,
        before,
      })
    : null;
  if (before && !cursor) fail(422, "validation");
  const rows = await all<Row & ModerationNames>(
    db,
    `SELECT h.*, COALESCE(m.name, target.name) AS userName, creator.name AS createdByName, revoker.name AS revokedByName
     FROM (
       SELECT ${columns} FROM ${table} WHERE ${where}
         ${cursor ? "AND (created_at, id) < ($date, $before)" : ""}
       ORDER BY created_at DESC, id DESC LIMIT 101
     ) h
     LEFT JOIN members m ON m.classroom_id = h.classroomId AND m.user_id = h.userId
     LEFT JOIN users target ON target.id = h.userId
     LEFT JOIN users creator ON creator.id = h.createdBy
     LEFT JOIN users revoker ON revoker.id = h.revokedBy
     ORDER BY h.createdAt DESC, h.id DESC`,
    { ...params, before, date: cursor?.created_at },
  );
  return {
    items: rows.slice(0, 100).map((row) => ({
      ...record(row),
      userName: row.userName,
      createdByName: row.createdByName,
      revokedByName: row.revokedByName,
    })),
    nextCursor: rows.length > 100 ? (rows[99]?.id ?? null) : null,
  };
}
