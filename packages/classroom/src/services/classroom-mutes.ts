import type { ClassroomMute } from "@socrates/contract";
import { all, fail, newId, nowIso, one } from "@socrates/lib";

const columns = `id, classroom_id AS classroomId, user_id AS userId, created_by AS createdBy,
  reason, created_at AS createdAt, expires_at AS expiresAt, revoked_at AS revokedAt, revoked_by AS revokedBy`;
type MuteRow = Omit<ClassroomMute, "status">;

const eligible = `SELECT u.id, u.name
  FROM (
    SELECT user_id FROM members WHERE classroom_id = $cid
    UNION
    SELECT p.user_id FROM activities a JOIN activity_participants p ON p.activity_id = a.id
    WHERE a.classroom_id = $cid AND p.user_id IS NOT NULL AND p.kind IN ('member', 'guest')
  ) target
  JOIN users u ON u.id = target.user_id
  JOIN classrooms c ON c.id = $cid AND c.teacher_id <> u.id`;

const active = "revoked_at IS NULL AND expires_at > $at";

function record(row: MuteRow, at: string): ClassroomMute {
  return { ...row, status: row.revokedAt !== null ? "revoked" : row.expiresAt > at ? "active" : "expired" };
}

export async function requireMuteManager(db: D1Database, cid: string, actor: { id: string; isAdmin: boolean }) {
  const classroom = await one<{ teacher_id: string }>(db, "SELECT teacher_id FROM classrooms WHERE id = $cid", { cid });
  if (!classroom) fail(404, "not_found");
  if (classroom.teacher_id !== actor.id && !actor.isAdmin) fail(403, "forbidden");
}

export async function createClassroomMute(
  db: D1Database,
  cid: string,
  actor: string,
  input: { userId: string; reason: string; expiresAt: string },
) {
  const at = nowIso();
  const expiresAt = new Date(input.expiresAt).toISOString();
  if (expiresAt <= at) fail(422, "validation");
  const row = await one<MuteRow>(
    db,
    `INSERT INTO classroom_mutes (id, classroom_id, user_id, created_by, reason, created_at, expires_at)
     SELECT $id, $cid, $userId, $actor, $reason, $at, $expiresAt
     WHERE EXISTS (SELECT 1 FROM (${eligible}) WHERE id = $userId)
       AND NOT EXISTS (SELECT 1 FROM classroom_mutes WHERE classroom_id = $cid AND user_id = $userId AND ${active})
     RETURNING ${columns}`,
    { ...input, id: newId("mute_"), cid, actor, at, expiresAt },
  );
  if (row) return record(row, at);
  if (!(await one(db, `SELECT id FROM (${eligible}) WHERE id = $userId`, { cid, userId: input.userId }))) {
    fail(404, "not_found");
  }
  fail(409, "conflict");
}

export async function classroomMuteHistory(db: D1Database, cid: string, before?: string) {
  const at = nowIso();
  const cursor = before
    ? await one<{ created_at: string; id: string }>(
        db,
        "SELECT created_at, id FROM classroom_mutes WHERE classroom_id = $cid AND id = $before",
        { cid, before },
      )
    : null;
  if (before && !cursor) fail(422, "validation");
  const rows = await all<MuteRow>(
    db,
    `SELECT ${columns} FROM classroom_mutes WHERE classroom_id = $cid
       AND ($date IS NULL OR (created_at, id) < ($date, $id))
     ORDER BY created_at DESC, id DESC LIMIT 101`,
    { cid, date: cursor?.created_at ?? null, id: cursor?.id ?? null },
  );
  return {
    items: rows.slice(0, 100).map((row) => record(row, at)),
    nextCursor: rows.length > 100 ? (rows[99]?.id ?? null) : null,
  };
}

export async function classroomMuteTargets(db: D1Database, cid: string) {
  const items = await all<{
    id: string;
    name: string;
    expiresAt: string | null;
    muteId: string | null;
    reason: string | null;
  }>(
    db,
    `WITH current_mutes AS (
       SELECT id, user_id, expires_at, reason FROM classroom_mutes WHERE classroom_id = $cid AND ${active}
     ), targets AS (
       SELECT id, name FROM (${eligible})
       UNION
       SELECT m.user_id, COALESCE(u.name, m.user_id) FROM current_mutes m LEFT JOIN users u ON u.id = m.user_id
     )
     SELECT target.id, target.name, m.id AS muteId, m.expires_at AS expiresAt, m.reason
     FROM targets target LEFT JOIN current_mutes m ON m.user_id = target.id
     ORDER BY target.name, target.id`,
    { cid, at: nowIso() },
  );
  return { items };
}

export async function revokeClassroomMute(db: D1Database, cid: string, id: string, actor: string) {
  const params = { cid, id, actor, at: nowIso() };
  const row = await one<MuteRow>(
    db,
    `UPDATE classroom_mutes SET revoked_at = $at, revoked_by = $actor
     WHERE classroom_id = $cid AND id = $id AND ${active} RETURNING ${columns}`,
    params,
  );
  const current =
    row ??
    (await one<MuteRow>(db, `SELECT ${columns} FROM classroom_mutes WHERE classroom_id = $cid AND id = $id`, {
      cid,
      id,
    }));
  if (!current) fail(404, "not_found");
  return record(current, params.at);
}

export async function activityMuteExpiry(db: D1Database, activityId: string, userId: string) {
  const mute = await one<{ expiresAt: string }>(
    db,
    `SELECT expires_at AS expiresAt FROM classroom_mutes
     WHERE classroom_id = (SELECT classroom_id FROM activities WHERE id = $activityId)
       AND user_id = $userId AND ${active}
       AND NOT EXISTS (SELECT 1 FROM classrooms c WHERE c.id = classroom_mutes.classroom_id AND c.teacher_id = $userId)
     ORDER BY expires_at DESC LIMIT 1`,
    { activityId, userId, at: nowIso() },
  );
  return mute?.expiresAt ?? null;
}
