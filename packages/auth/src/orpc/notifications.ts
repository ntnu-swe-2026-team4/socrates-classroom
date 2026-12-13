import { NotificationInputSchema, type Notification } from "@socrates/contract";
import { all, batchWithAdminAction, fail, newId, nowIso, one, run } from "@socrates/lib";
import type { RestContext } from "@socrates/contract/orpc";
import type { AuthPorts, AuthImplementer } from "./ports";
import { requireAdminOf, requireUserOf, userOf } from "./ports";

const FEED_LIMIT = 30;

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  created_at: string;
}

/** Read-state contract: an item is unread iff it was created strictly after
 * the per-user watermark, compared as epochs (never as raw ISO strings, whose
 * ordering breaks if the stored format ever drifts). An unparseable or missing
 * watermark means "nothing seen yet"; an item stamped at the exact watermark
 * instant counts as read so the badge always clears after "seen". */
function unreadCount(rows: NotificationRow[], watermark: number | null): number {
  if (watermark === null) return rows.length;
  return rows.filter((row) => {
    const at = Date.parse(row.created_at);
    return Number.isFinite(at) && at > watermark;
  }).length;
}

const toNotification = (row: NotificationRow): Notification => ({
  id: row.id,
  title: row.title,
  body: row.body,
  createdAt: row.created_at,
});

export function registerNotifications(implementer: AuthImplementer, ports: AuthPorts, context: RestContext) {
  const list = implementer.notifications.list.handler(async () => {
    const user = userOf(context);
    const rows = await all<NotificationRow>(
      ports.db,
      "SELECT id, title, body, created_at FROM notifications ORDER BY created_at DESC, id DESC LIMIT $limit",
      { limit: FEED_LIMIT },
    );
    const seen = user
      ? await one<{ notifications_seen_at: string | null }>(
          ports.db,
          "SELECT notifications_seen_at FROM users WHERE id = $id",
          { id: user.id },
        )
      : null;
    const seenAt = seen?.notifications_seen_at ?? null;
    const watermark = seenAt === null ? null : Date.parse(seenAt);
    const feed = {
      items: rows.map(toNotification),
      unread: user ? unreadCount(rows, Number.isFinite(watermark) ? watermark : null) : null,
    };
    return feed;
  });

  const seen = implementer.notifications.seen.handler(async () => {
    const user = requireUserOf(context);
    await run(ports.db, "UPDATE users SET notifications_seen_at = $at WHERE id = $id", { at: nowIso(), id: user.id });
    return undefined;
  });

  const adminCreate = implementer.notifications.adminCreate.handler(async ({ input }) => {
    await requireAdminOf(context);
    const parsed = NotificationInputSchema.parse(input);
    const admin = requireAdminOf(context);
    const id = newId("n_");
    const at = nowIso();
    await batchWithAdminAction(
      ports.db,
      [
        {
          sql: "INSERT INTO notifications (id, title, body, created_by, created_at) VALUES ($id, $title, $body, $by, $at)",
          params: { id, title: parsed.title, body: parsed.body, by: admin.id, at },
        },
      ],
      {
        actorId: admin.id,
        action: "notification.broadcast",
        target: `notification:${id}`,
        after: { title: parsed.title },
      },
    );
    const row = await one<NotificationRow>(
      ports.db,
      "SELECT id, title, body, created_at FROM notifications WHERE id = $id",
      {
        id,
      },
    );
    if (!row) fail(500, "internal_error");
    return toNotification(row);
  });

  return { list, seen, adminCreate };
}
