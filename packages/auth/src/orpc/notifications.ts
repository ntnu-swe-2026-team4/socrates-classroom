import type { Notification } from "@socrates/contract";
import { all, batchWithAdminAction, fail, newId, nowIso, one, run } from "@socrates/lib";
import { enforceIpLimitByHeader } from "@socrates/lib/http";
import { requireAdminOf, requireUserOf, userOf, type AuthImplementer } from "./ports";

const FEED_LIMIT = 30;

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  created_at: string;
}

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

export function registerNotifications(implementer: AuthImplementer) {
  const list = implementer.notifications.list.handler(async ({ context }) => {
    const ports = context.authPorts;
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
    return {
      items: rows.map(toNotification),
      unread: user ? unreadCount(rows, Number.isFinite(watermark) ? watermark : null) : null,
    };
  });

  const seen = implementer.notifications.seen.handler(async ({ context }) => {
    const user = requireUserOf(context);
    await run(context.authPorts.db, "UPDATE users SET notifications_seen_at = $at WHERE id = $id", {
      at: nowIso(),
      id: user.id,
    });
    return undefined;
  });

  const adminCreate = implementer.notifications.adminCreate.handler(async ({ input, context }) => {
    const ports = context.authPorts;
    await enforceIpLimitByHeader(ports.rateLimiter, context.connectingIp, "admin-create-notification", 30);
    const admin = requireAdminOf(context);
    const id = newId("n_");
    const at = nowIso();
    await batchWithAdminAction(
      ports.db,
      [
        {
          sql: "INSERT INTO notifications (id, title, body, created_by, created_at) VALUES ($id, $title, $body, $by, $at)",
          params: { id, title: input.title, body: input.body, by: admin.id, at },
        },
      ],
      {
        actorId: admin.id,
        action: "notification.broadcast",
        target: `notification:${id}`,
        after: { title: input.title },
      },
    );
    const row = await one<NotificationRow>(
      ports.db,
      "SELECT id, title, body, created_at FROM notifications WHERE id = $id",
      { id },
    );
    if (!row) fail(500, "internal_error");
    return toNotification(row);
  });

  return { list, seen, adminCreate };
}
