import { one, run } from "@socrates/lib/d1";

const THRESHOLDS = [60, 80, 100] as const;
const CLAIM_TTL_MS = 60_000;

export function monthWindow(now = new Date()): { start: string; label: string } {
  const label = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return { start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(), label };
}

export const QUOTA_ALERT_THRESHOLDS: readonly number[] = THRESHOLDS;

export type QuotaAlertTable = "teacher_quota_alerts" | "admin_quota_alerts";

/** Outcome of one announce attempt: only `sent` may close a threshold out for the window. */
export type QuotaAnnounceOutcome =
  | { kind: "sent" }
  | { kind: "undeliverable"; reason: "email-path-unconfigured" | "no-recipients" }
  | { kind: "failed"; error: unknown };

/**
 * Claim-and-announce for the 60/80/100% quota watermarks, shared by the
 * teacher and admin credential pools. The alerts table dedupes one announce
 * per (scope, window, threshold); a claim younger than the lease is left
 * alone, an orphaned stale claim is stolen, and a `failed` announce re-arms
 * the threshold by deleting its claim. `sent` writes the terminal `sent_at`;
 * `undeliverable` keeps a pending claim but must never mark the threshold
 * sent — a missing email path is not a delivered alert (#591). The `sent`
 * write and the `failed` delete are guarded by `claimed_at` ownership: if the
 * claim lease expired mid-announce and another recorder stole the claim, a
 * late announcer must neither overwrite the new owner's terminal `sent_at`
 * nor delete a claim that is being announced right now.
 *
 * The pending-claim check is read-first: a fresh pending claim (the steady
 * state while the email path stays unconfigured) must cost zero D1 writes per
 * request — claim-by-blind-INSERT would make every keyed turn pay a doomed
 * `INSERT OR IGNORE` plus a steal `UPDATE` per crossed threshold forever.
 */
export async function claimQuotaThresholds(
  db: D1Database,
  table: QuotaAlertTable,
  scope: Record<string, string>,
  spend: number,
  quota: number,
  announce: (threshold: number) => Promise<QuotaAnnounceOutcome>,
): Promise<void> {
  const columns = Object.keys(scope);
  const columnList = columns.join(", ");
  const valueList = columns.map((column) => `$${column}`).join(", ");
  const where = columns.map((column) => `${column} = $${column}`).join(" AND ");
  const { label } = monthWindow();

  const readClaim = async (threshold: number) =>
    await one<{ claimed_at: string; sent_at: string | null }>(
      db,
      `SELECT claimed_at, sent_at FROM ${table}
       WHERE window = $win AND threshold = $threshold AND ${where}`,
      { ...scope, win: label, threshold },
    );

  /** Announce under an owned claim; the `sent` write and the `failed` delete land only while
   * `claimed_at` still names us (the ownership check survives a mid-announce steal). */
  const finish = async (threshold: number, claimedAt: string): Promise<void> => {
    const outcome = await announce(threshold);
    if (outcome.kind === "sent") {
      await run(
        db,
        `UPDATE ${table} SET sent_at = $at
         WHERE window = $win AND threshold = $threshold AND claimed_at = $at AND ${where}`,
        { ...scope, win: label, threshold, at: claimedAt },
      );
      return;
    }
    if (outcome.kind === "failed") {
      await run(
        db,
        `DELETE FROM ${table} WHERE window = $win AND threshold = $threshold AND claimed_at = $claimed AND ${where}`,
        { ...scope, win: label, threshold, claimed: claimedAt },
      );
    }
  };

  for (const threshold of THRESHOLDS) {
    if (spend * 100 < quota * threshold - 1e-9) continue;
    const stale = new Date(Date.now() - CLAIM_TTL_MS).toISOString();
    const existing = await readClaim(threshold);
    if (existing !== null) {
      if (existing.sent_at !== null) continue;
      if (existing.claimed_at > stale) continue;
    }
    const claimedAt = new Date().toISOString();
    if (existing === null) {
      const claim = await run(
        db,
        `INSERT OR IGNORE INTO ${table} (${columnList}, window, threshold, claimed_at)
         VALUES (${valueList}, $win, $threshold, $claimed)`,
        { ...scope, win: label, threshold, claimed: claimedAt },
      );
      if (claim.meta.changes === 1) {
        await finish(threshold, claimedAt);
        continue;
      }
      // Lost the insert race: re-read and apply the same rules to the winner's claim.
      const winner = await readClaim(threshold);
      if (winner === null || winner.sent_at !== null || winner.claimed_at > stale) continue;
    }
    const steal = await run(
      db,
      `UPDATE ${table} SET claimed_at = $claimed
       WHERE window = $win AND threshold = $threshold AND sent_at IS NULL AND claimed_at <= $stale AND ${where}`,
      { ...scope, win: label, threshold, claimed: claimedAt, stale },
    );
    if (steal.meta.changes !== 1) continue;
    await finish(threshold, claimedAt);
  }
}
