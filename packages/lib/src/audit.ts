import { batch, type Db, type SqlEntry } from "./d1";

export interface AdminActionEntry {
  actorId: string;
  action: string;
  target: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

/**
 * Batch-composable audit row. Summaries MUST be plain JSON without key
 * material — last4 only.
 */
export function adminActionEntry(entry: AdminActionEntry): SqlEntry {
  return {
    sql: `INSERT INTO admin_actions (actor_id, action, target, before_json, after_json)
          VALUES ($actor, $action, $target, $before, $after)`,
    params: {
      actor: entry.actorId,
      action: entry.action,
      target: entry.target,
      before: entry.before === undefined || entry.before === null ? null : JSON.stringify(entry.before),
      after: entry.after === undefined || entry.after === null ? null : JSON.stringify(entry.after),
    },
  };
}

/**
 * Sole entry point for audited admin writes: the action and its audit row
 * commit or roll back together in one `batch()`, so a half-committed action
 * cannot be constructed through this API.
 */
export function batchWithAdminAction(
  db: Db,
  entries: SqlEntry[],
  action: AdminActionEntry,
): Promise<D1Result<Record<string, unknown>>[]> {
  return batch(db, [...entries, adminActionEntry(action)]);
}
