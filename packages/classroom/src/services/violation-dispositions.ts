import type {
  ActivityRestriction,
  ClassroomDisposition,
  ClassroomDispositionCreateInput,
  ClassroomDispositionRecord,
  DispositionAction,
  DispositionStatus,
  DispositionSummary,
  DispositionTarget,
} from "@socrates/contract";
import { all, fail, fetchPage, newId, nowIso, one, type Db } from "@socrates/lib";

const COLUMNS = `id, classroom_id AS classroomId, target_user_id AS userId, actor_id AS actorId,
  action, reason, created_at AS createdAt, expires_at AS expiresAt, revoked_at AS revokedAt, revoked_by AS revokedBy`;

const RECORD_COLUMNS = `d.id, d.classroom_id AS classroomId, d.target_user_id AS userId, d.actor_id AS actorId,
  d.action, d.reason, d.created_at AS createdAt, d.expires_at AS expiresAt,
  d.revoked_at AS revokedAt, d.revoked_by AS revokedBy,
  COALESCE(m.name, target.name) AS userName, creator.name AS actorName, revoker.name AS revokedByName`;

const RECORD_JOINS = `LEFT JOIN members m ON m.classroom_id = d.classroom_id AND m.user_id = d.target_user_id
  LEFT JOIN users target ON target.id = d.target_user_id
  LEFT JOIN users creator ON creator.id = d.actor_id
  LEFT JOIN users revoker ON revoker.id = d.revoked_by`;

export const dispositionTargetsSql = `SELECT u.id, COALESCE(m.name, u.name) AS name
  FROM (
    SELECT user_id FROM members WHERE classroom_id = $cid
    UNION
    SELECT p.user_id FROM activities a JOIN activity_participants p ON p.activity_id = a.id
    WHERE a.classroom_id = $cid AND p.user_id IS NOT NULL AND p.kind IN ('member', 'guest')
  ) target
  JOIN users u ON u.id = target.user_id
  LEFT JOIN members m ON m.classroom_id = $cid AND m.user_id = u.id
  JOIN classrooms c ON c.id = $cid AND c.teacher_id <> u.id`;

export function classroomInteractionAllowedSql(classroomColumn: string, uidParam: string): string {
  return `NOT EXISTS (
    SELECT 1 FROM violation_dispositions d JOIN classrooms room ON room.id = d.classroom_id
    WHERE d.classroom_id = ${classroomColumn} AND d.target_user_id = ${uidParam}
      AND d.action = 'ban' AND d.revoked_at IS NULL AND room.teacher_id <> d.target_user_id
  )`;
}

export function dispositionStatusOf(
  row: { action: DispositionAction; expiresAt: string | null; revokedAt: string | null },
  at: string,
): DispositionStatus {
  if (row.revokedAt !== null) return "revoked";
  if (row.action === "ban") return "active";
  return row.expiresAt !== null && row.expiresAt > at ? "active" : "expired";
}

interface DispositionRow {
  id: string;
  classroomId: string;
  userId: string;
  actorId: string;
  action: DispositionAction;
  reason: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  revokedBy: string | null;
}

interface DispositionRecordRow extends DispositionRow {
  userName: string | null;
  actorName: string | null;
  revokedByName: string | null;
}

interface TargetRow {
  userId: string;
  name: string | null;
  dispositionId: string | null;
  action: DispositionAction | null;
  reason: string | null;
  createdAt: string | null;
  expiresAt: string | null;
}

function recordOf(row: DispositionRow, at: string): ClassroomDisposition {
  return { ...row, status: dispositionStatusOf(row, at) };
}

function recordWithNames(row: DispositionRecordRow, at: string): ClassroomDispositionRecord {
  return {
    ...recordOf(row, at),
    userName: row.userName,
    actorName: row.actorName,
    revokedByName: row.revokedByName,
  };
}

export async function requireDispositionManager(
  db: Db,
  classroomId: string,
  actor: { id: string; isAdmin: boolean },
): Promise<string> {
  const classroom = await one<{ teacher_id: string; name: string }>(
    db,
    "SELECT teacher_id, name FROM classrooms WHERE id = $cid",
    { cid: classroomId },
  );
  if (!classroom) fail(404, "not_found");
  if (classroom.teacher_id !== actor.id && !actor.isAdmin) fail(403, "forbidden");
  return classroom.name;
}

export async function createDisposition(
  db: Db,
  classroomId: string,
  actorId: string,
  input: ClassroomDispositionCreateInput,
): Promise<ClassroomDisposition> {
  if (actorId === input.userId) fail(409, "conflict");
  const at = nowIso();
  let expiresAt: string | null = null;
  if (input.action === "mute") {
    if (!input.expiresAt) fail(422, "validation");
    expiresAt = new Date(input.expiresAt).toISOString();
    if (expiresAt <= at) fail(422, "validation");
  }
  const conflictClause =
    input.action === "ban"
      ? "ON CONFLICT(classroom_id, target_user_id) WHERE action = 'ban' AND revoked_at IS NULL DO NOTHING"
      : "";
  const row = await one<DispositionRow>(
    db,
    `INSERT INTO violation_dispositions
       (id, classroom_id, target_user_id, actor_id, action, reason, created_at, expires_at)
     SELECT $id, $cid, $userId, $actor, $action, $reason, $at, $expiresAt
     WHERE EXISTS (SELECT 1 FROM (${dispositionTargetsSql}) WHERE id = $userId)
       AND NOT EXISTS (
         SELECT 1 FROM violation_dispositions
         WHERE classroom_id = $cid AND target_user_id = $userId AND revoked_at IS NULL
           AND (action = 'ban' OR expires_at > $at)
       )
     ${conflictClause}
     RETURNING ${COLUMNS}`,
    {
      id: newId(input.action === "ban" ? "ban_" : "mute_"),
      cid: classroomId,
      userId: input.userId,
      actor: actorId,
      action: input.action,
      reason: input.reason,
      at,
      expiresAt,
    },
  );
  if (row) return recordOf(row, at);
  const eligible = await one<{ id: string }>(db, `SELECT id FROM (${dispositionTargetsSql}) WHERE id = $userId`, {
    cid: classroomId,
    userId: input.userId,
  });
  if (!eligible) fail(404, "not_found");
  fail(409, "conflict");
}

export async function revokeDisposition(
  db: Db,
  classroomId: string,
  dispositionId: string,
  actorId: string,
): Promise<ClassroomDisposition> {
  const at = nowIso();
  const updated = await one<DispositionRow>(
    db,
    `UPDATE violation_dispositions SET revoked_at = $at, revoked_by = $actor
     WHERE classroom_id = $cid AND id = $id AND revoked_at IS NULL
       AND (action = 'ban' OR expires_at > $at)
     RETURNING ${COLUMNS}`,
    { cid: classroomId, id: dispositionId, actor: actorId, at },
  );
  if (updated) return recordOf(updated, at);
  const current = await one<DispositionRow>(
    db,
    `SELECT ${COLUMNS} FROM violation_dispositions WHERE classroom_id = $cid AND id = $id`,
    { cid: classroomId, id: dispositionId },
  );
  if (!current) fail(404, "not_found");
  return recordOf(current, at);
}

export async function listDispositions(db: Db, classroomId: string, query: { limit?: number; cursor?: string }) {
  const now = nowIso();
  return fetchPage(
    (limit, at, after) =>
      all<DispositionRecordRow>(
        db,
        `SELECT ${RECORD_COLUMNS} FROM violation_dispositions d ${RECORD_JOINS}
         WHERE d.classroom_id = $cid
           AND ($at IS NULL OR (d.created_at, d.id) < ($at, $after))
         ORDER BY d.created_at DESC, d.id DESC LIMIT $limit`,
        { cid: classroomId, at, after, limit },
      ),
    query,
    (row) => [row.createdAt, row.id],
    (row) => recordWithNames(row, now),
  );
}

export async function dispositionTargets(db: Db, classroomId: string): Promise<DispositionTarget[]> {
  const at = nowIso();
  const rows = await all<TargetRow>(
    db,
    `WITH active AS (
       SELECT id, target_user_id, action, reason, created_at, expires_at
       FROM violation_dispositions
       WHERE classroom_id = $cid AND revoked_at IS NULL
         AND (action = 'ban' OR (action = 'mute' AND expires_at > $at))
     ), targets AS (
       SELECT id FROM (${dispositionTargetsSql})
       UNION
       SELECT target_user_id FROM active
     )
     SELECT t.id AS userId, COALESCE(m.name, u.name) AS name,
       a.id AS dispositionId, a.action, a.reason, a.created_at AS createdAt, a.expires_at AS expiresAt
     FROM targets t
     LEFT JOIN active a ON a.target_user_id = t.id
     LEFT JOIN users u ON u.id = t.id
     LEFT JOIN members m ON m.classroom_id = $cid AND m.user_id = t.id
     ORDER BY name, t.id, a.expires_at DESC, a.created_at DESC, a.id DESC`,
    { cid: classroomId, at },
  );
  const seen = new Set<string>();
  const items: DispositionTarget[] = [];
  for (const row of rows) {
    if (seen.has(row.userId)) continue;
    seen.add(row.userId);
    const restriction: DispositionSummary | null =
      row.dispositionId !== null && row.action !== null && row.reason !== null && row.createdAt !== null
        ? {
            id: row.dispositionId,
            action: row.action,
            reason: row.reason,
            createdAt: row.createdAt,
            expiresAt: row.expiresAt,
          }
        : null;
    items.push({ userId: row.userId, name: row.name, restriction });
  }
  return items;
}

export async function activeDispositionsByUser(
  db: Db,
  classroomId: string,
  at: string,
): Promise<Map<string, DispositionSummary>> {
  const rows = await all<{
    id: string;
    targetUserId: string;
    action: DispositionAction;
    reason: string;
    createdAt: string;
    expiresAt: string | null;
  }>(
    db,
    `SELECT id, target_user_id AS targetUserId, action, reason, created_at AS createdAt, expires_at AS expiresAt
     FROM violation_dispositions
     WHERE classroom_id = $cid AND revoked_at IS NULL
       AND (action = 'ban' OR (action = 'mute' AND expires_at > $at))
     ORDER BY CASE action WHEN 'ban' THEN 0 ELSE 1 END, expires_at DESC, created_at DESC, id DESC`,
    { cid: classroomId, at },
  );
  const map = new Map<string, DispositionSummary>();
  for (const row of rows) {
    if (map.has(row.targetUserId)) continue;
    map.set(row.targetUserId, {
      id: row.id,
      action: row.action,
      reason: row.reason,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    });
  }
  return map;
}

export async function activityRestriction(db: Db, activityId: string, userId: string): Promise<ActivityRestriction> {
  const row = await one<{ action: DispositionAction; expiresAt: string | null }>(
    db,
    `SELECT action, expires_at AS expiresAt
     FROM violation_dispositions
     WHERE classroom_id = (SELECT classroom_id FROM activities WHERE id = $aid)
       AND target_user_id = $uid AND revoked_at IS NULL
       AND (action = 'ban' OR (action = 'mute' AND expires_at > $at))
       AND NOT EXISTS (
         SELECT 1 FROM classrooms c WHERE c.id = violation_dispositions.classroom_id AND c.teacher_id = $uid
       )
     ORDER BY CASE action WHEN 'ban' THEN 0 ELSE 1 END, expires_at DESC LIMIT 1`,
    { aid: activityId, uid: userId, at: nowIso() },
  );
  if (!row) return { kind: "none" };
  if (row.action === "ban") return { kind: "ban" };
  if (row.expiresAt === null) return { kind: "none" };
  return { kind: "mute", expiresAt: row.expiresAt };
}

export async function classroomInteractionAllowed(db: Db, classroomId: string, userId: string): Promise<boolean> {
  const allowed = await one<{ ok: number }>(
    db,
    `SELECT 1 AS ok WHERE ${classroomInteractionAllowedSql("$cid", "$uid")}`,
    { cid: classroomId, uid: userId },
  );
  return allowed !== null;
}

export async function requireClassroomInteraction(db: Db, classroomId: string, userId: string): Promise<void> {
  if (!(await classroomInteractionAllowed(db, classroomId, userId))) fail(403, "classroom_banned");
}

export async function dispositionsByUserInWindow(
  db: Db,
  classroomId: string,
  start: string,
  end: string,
): Promise<Map<string, ClassroomDispositionRecord[]>> {
  const now = nowIso();
  const rows = await all<DispositionRecordRow>(
    db,
    `SELECT ${RECORD_COLUMNS} FROM violation_dispositions d ${RECORD_JOINS}
     WHERE d.classroom_id = $cid AND d.created_at < $end
       AND (d.revoked_at IS NULL OR (d.revoked_at > $start AND d.revoked_at > d.created_at))
       AND (d.action = 'ban' OR d.expires_at > $start)
     ORDER BY d.created_at DESC, d.id DESC`,
    { cid: classroomId, start, end },
  );
  const grouped = new Map<string, ClassroomDispositionRecord[]>();
  for (const row of rows) {
    const list = grouped.get(row.userId) ?? [];
    list.push(recordWithNames(row, now));
    grouped.set(row.userId, list);
  }
  return grouped;
}
