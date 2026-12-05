import { Hono } from "hono";
import { NotificationInputSchema, type Notification, type NotificationFeed } from "@socrates/contract";
import { all, one, run } from "@socrates/lib";
import { batchWithAdminAction } from "@socrates/lib";
import {
  fail,
  guardAdmin,
  newId,
  nowIso,
  rateLimit,
  requireAdmin,
  requireUser,
  sessionUserOf,
  validateJson,
} from "@socrates/lib";
import type { AppEnv } from "../env";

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

export function notificationRoutes() {
  return new Hono<AppEnv>()
    .get("/notifications", async (c) => {
      const user = sessionUserOf(c);
      const rows = await all<NotificationRow>(
        c.env.DB,
        "SELECT id, title, body, created_at FROM notifications ORDER BY created_at DESC, id DESC LIMIT $limit",
        { limit: FEED_LIMIT },
      );
      const seen = user
        ? await one<{ notifications_seen_at: string | null }>(
            c.env.DB,
            "SELECT notifications_seen_at FROM users WHERE id = $id",
            { id: user.id },
          )
        : null;
      const seenAt = seen?.notifications_seen_at ?? null;
      const watermark = seenAt === null ? null : Date.parse(seenAt);
      const feed: NotificationFeed = {
        items: rows.map(toNotification),
        unread: user ? unreadCount(rows, Number.isFinite(watermark) ? watermark : null) : null,
      };
      return c.json(feed);
    })
    .post("/notifications/seen", async (c) => {
      const user = requireUser(c);
      await run(c.env.DB, "UPDATE users SET notifications_seen_at = $at WHERE id = $id", { at: nowIso(), id: user.id });
      return c.body(null, 204);
    })
    .post(
      "/admin/notifications",
      guardAdmin(),
      rateLimit("admin-create-notification", 30),
      validateJson(NotificationInputSchema),
      async (c) => {
        const admin = requireAdmin(c);
        const input = c.req.valid("json");
        const id = newId("n_");
        const at = nowIso();
        await batchWithAdminAction(
          c.env.DB,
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
          c.env.DB,
          "SELECT id, title, body, created_at FROM notifications WHERE id = $id",
          { id },
        );
        if (!row) fail(500, "internal_error");
        return c.json(toNotification(row), 201);
      },
    );
}
