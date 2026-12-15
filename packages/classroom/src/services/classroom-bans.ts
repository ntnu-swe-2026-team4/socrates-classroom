import type { ClassroomBan } from "@socrates/contract";
import { all, fail, newId, nowIso, one } from "@socrates/lib";
import { moderationTargetsSql } from "./classroom-mutes";

const columns = `id, classroom_id AS classroomId, user_id AS userId, created_by AS createdBy,
  reason, created_at AS createdAt, revoked_at AS revokedAt, revoked_by AS revokedBy`;
type BanRow = Omit<ClassroomBan, "status" | "revokedAt" | "revokedBy"> &
  ({ revokedAt: null; revokedBy: null } | { revokedAt: string; revokedBy: string });

function record(row: BanRow): ClassroomBan {
  return row.revokedAt === null ? { ...row, status: "active" } : { ...row, status: "revoked" };
}

export function classroomInteractionAllowedSql(
  classroomColumn: "$cid" | "i.classroom_id" | "(SELECT classroom_id FROM activities WHERE id = $aid)",
  uidParam: "$uid",
) {
  return `NOT EXISTS (
    SELECT 1 FROM classroom_bans b JOIN classrooms room ON room.id = b.classroom_id
    WHERE b.classroom_id = ${classroomColumn} AND b.user_id = ${uidParam}
      AND b.revoked_at IS NULL AND room.teacher_id <> b.user_id
  )`;
}

export async function requireClassroomInteraction(db: D1Database, cid: string, userId: string) {
  const allowed = await one(db, `SELECT 1 WHERE ${classroomInteractionAllowedSql("$cid", "$uid")}`, {
    cid,
    uid: userId,
  });
  if (!allowed) fail(403, "classroom_banned");
}

export async function createClassroomBan(
  db: D1Database,
  cid: string,
  actor: string,
  input: { userId: string; reason: string },
) {
  if (actor === input.userId) fail(409, "conflict");
  const row = await one<BanRow>(
    db,
    `INSERT INTO classroom_bans (id, classroom_id, user_id, created_by, reason, created_at)
     SELECT $id, $cid, $userId, $actor, $reason, $at
     WHERE EXISTS (SELECT 1 FROM (${moderationTargetsSql}) WHERE id = $userId)
     ON CONFLICT(classroom_id, user_id) WHERE revoked_at IS NULL DO NOTHING
     RETURNING ${columns}`,
    { ...input, id: newId("ban_"), cid, actor, at: nowIso() },
  );
  if (row) return record(row);
  if (await one(db, `SELECT id FROM (${moderationTargetsSql}) WHERE id = $userId`, { cid, userId: input.userId })) {
    fail(409, "conflict");
  }
  fail(404, "not_found");
}

export async function revokeClassroomBan(db: D1Database, cid: string, id: string, actor: string) {
  const updated = await one<BanRow>(
    db,
    `UPDATE classroom_bans SET revoked_at = MAX(created_at, $at), revoked_by = $actor
     WHERE classroom_id = $cid AND id = $id AND revoked_at IS NULL RETURNING ${columns}`,
    { cid, id, actor, at: nowIso() },
  );
  const row =
    updated ??
    (await one<BanRow>(db, `SELECT ${columns} FROM classroom_bans WHERE classroom_id = $cid AND id = $id`, {
      cid,
      id,
    }));
  if (!row) fail(404, "not_found");
  return record(row);
}

export async function classroomBanHistory(db: D1Database, cid: string, before?: string) {
  const cursor = before
    ? await one<{ created_at: string; id: string }>(
        db,
        "SELECT created_at, id FROM classroom_bans WHERE classroom_id = $cid AND id = $before",
        { cid, before },
      )
    : null;
  if (before && !cursor) fail(422, "validation");
  const rows = await all<BanRow>(
    db,
    `SELECT ${columns} FROM classroom_bans WHERE classroom_id = $cid
       AND ($date IS NULL OR (created_at, id) < ($date, $id))
     ORDER BY created_at DESC, id DESC LIMIT 101`,
    { cid, date: cursor?.created_at ?? null, id: cursor?.id ?? null },
  );
  return {
    items: rows.slice(0, 100).map(record),
    nextCursor: rows.length > 100 ? (rows[99]?.id ?? null) : null,
  };
}
