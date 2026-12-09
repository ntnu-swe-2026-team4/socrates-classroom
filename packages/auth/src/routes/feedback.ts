import { Hono } from "hono";
import { FeedbackPageQuerySchema, FeedbackSubmitInputSchema, type FeedbackEntry } from "@socrates/contract";
import { all, fetchPage, one, run } from "@socrates/lib";
import { guardAdmin, newId, nowIso, rateLimit, sessionUserOf, validateJson, validateQuery } from "@socrates/lib";
import type { AppEnv } from "../env";

const USER_AGENT_MAX = 500;

interface FeedbackRow {
  id: string;
  rating: FeedbackEntry["rating"];
  message: string;
  email: string | null;
  route: string | null;
  mode: FeedbackEntry["mode"];
  user_agent: string | null;
  user_id: string | null;
  created_at: string;
}

function toFeedbackEntry(row: FeedbackRow): FeedbackEntry {
  return {
    id: row.id,
    rating: row.rating,
    message: row.message,
    email: row.email,
    route: row.route,
    mode: row.mode,
    userAgent: row.user_agent,
    userId: row.user_id,
    createdAt: row.created_at,
  };
}

export function feedbackRoutes() {
  return new Hono<AppEnv>()
    .post("/feedback", rateLimit("feedback-submit", 10), validateJson(FeedbackSubmitInputSchema), async (c) => {
      const user = sessionUserOf(c);
      const input = c.req.valid("json");
      const userAgent = c.req.header("User-Agent");
      await run(
        c.env.DB,
        `INSERT INTO feedback (id, rating, message, email, route, mode, user_agent, user_id, created_at)
         VALUES ($id, $rating, $message, $email, $route, $mode, $user_agent, $user_id, $created_at)`,
        {
          id: newId("fb"),
          rating: input.rating,
          message: input.message,
          email: input.email ?? null,
          route: input.route ?? null,
          mode: user ? "user" : "guest",
          user_agent: userAgent ? userAgent.slice(0, USER_AGENT_MAX) : null,
          user_id: user?.id ?? null,
          created_at: nowIso(),
        },
      );
      return c.body(null, 204);
    })
    .get("/admin/feedback", guardAdmin(), validateQuery(FeedbackPageQuerySchema), async (c) => {
      const counted = await one<{ total: number }>(c.env.DB, "SELECT COUNT(*) AS total FROM feedback", {});
      const total = counted?.total ?? 0;
      const page = await fetchPage(
        (limit, at, after) =>
          all<FeedbackRow>(
            c.env.DB,
            `SELECT id, rating, message, email, route, mode, user_agent, user_id, created_at FROM feedback
             WHERE ($at IS NULL OR (created_at, id) < ($at, $after))
             ORDER BY created_at DESC, id DESC LIMIT $limit`,
            { at, after, limit },
          ),
        c.req.valid("query"),
        (row) => [row.created_at, row.id],
        toFeedbackEntry,
      );
      return c.json({ ...page, total });
    });
}
