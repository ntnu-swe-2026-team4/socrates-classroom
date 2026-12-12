import { StoredAdminJsonCodec } from "@socrates/contract";
import { z } from "zod";
import { batch, type Db, type SqlEntry } from "./d1";

/** Closed vocabulary of audit action names. The feed API stays `string` (the
 * DB is the SSOT and old rows must stay readable), but every write goes
 * through this union, so a mistyped action name cannot compile. Adding an
 * action kind is a deliberate, reviewable schema event. */
export const ADMIN_AUDIT_ACTIONS = [
  "admin_key.create",
  "admin_key.update",
  "admin_key.delete",
  "admin_key_model.upsert",
  "admin_key_model.delete",
  "admin_key.order",
  "admin_key_model.order",
  "admin_key.zdr_approve",
  "teacher_key.enable",
  "teacher_key.disable",
  "admin_user.create",
  "admin_user.disable",
  "admin_user.enable",
  "settings.report_axes",
  "notification.broadcast",
  "system_topic.create",
  "system_topic.update",
  "system_topic.delete",
  "system_topic.retry",
  "topic_translation.backfill",
  "topic_translation.source_language",
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export interface AdminActionEntry {
  actorId: string;
  action: AdminAuditAction;
  target: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

/**
 * Batch-composable audit row. Summaries MUST be plain JSON without key
 * material — last4 only.
 */
function storedAdminJson(value: Record<string, unknown> | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  return JSON.stringify(z.encode(StoredAdminJsonCodec, value));
}
export function adminActionEntry(entry: AdminActionEntry, condition?: SqlEntry): SqlEntry {
  return {
    sql: `INSERT INTO admin_actions (actor_id, action, target, before_json, after_json)
          SELECT $actor, $action, $target, $before, $after
          ${condition ? `WHERE (${condition.sql})` : ""}`,
    params: {
      ...condition?.params,
      actor: entry.actorId,
      action: entry.action,
      target: entry.target,
      before: storedAdminJson(entry.before),
      after: storedAdminJson(entry.after),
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
