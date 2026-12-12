import type { Db } from "@socrates/lib";
import { all, one } from "@socrates/lib";

/**
 * WebSocket-upgrade authorization for the dialogue DOs, consumed by the edge
 * Worker before a principal is injected. The DOs themselves never re-run these
 * queries: mid-connection revocation is pushed from the revocation sites via
 * `disconnectMember`.
 */

/** A member (or the classroom's teacher) may open the activity chat thread. */
export async function chatThreadPermits(
  db: Db,
  activityId: string,
  participantId: string,
  userId: string,
): Promise<boolean> {
  const matching = await one(
    db,
    `SELECT 1 FROM activities a JOIN classrooms c ON c.id = a.classroom_id
     LEFT JOIN activity_participants p ON p.activity_id = a.id AND p.id = $pid
     WHERE a.id = $aid AND (c.teacher_id = $uid OR (
       a.mode = 'live' AND p.user_id = $uid AND (p.kind = 'guest' OR EXISTS (
         SELECT 1 FROM members m WHERE m.classroom_id = c.id AND m.user_id = $uid
       ))
     ))`,
    { aid: activityId, pid: participantId, uid: userId },
  );
  return matching !== null;
}

export async function soloThreadOwned(db: Db, userId: string, threadId: string): Promise<boolean> {
  const thread = await one<{ id: string }>(db, "SELECT id FROM solo_threads WHERE id = $id AND user_id = $uid", {
    id: threadId,
    uid: userId,
  });
  return thread !== null;
}

export async function soloThreadIdsOf(db: Db, userId: string): Promise<string[]> {
  const rows = await all<{ id: string }>(db, "SELECT id FROM solo_threads WHERE user_id = $uid", {
    uid: userId,
  });
  return rows.map((row) => row.id);
}
