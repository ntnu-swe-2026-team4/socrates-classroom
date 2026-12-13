import { Hono } from "hono";
import {
  FeedbackPageQuerySchema,
  FeedbackSubmitInputSchema,
  type FeedbackEntry,
  type FeedbackRating,
} from "@socrates/contract";
import { all, fetchPage, one, run } from "@socrates/lib";
import { guardAdmin, newId, nowIso, rateLimit, sessionUserOf, validateJson, validateQuery } from "@socrates/lib";
import type { AppEnv } from "../env";

const USER_AGENT_MAX = 500;

interface FeedbackRow {
  id: string;
  rating: FeedbackRating;
  message: string;
  email: string | null;
  route: string | null;
  user_agent: string | null;
  user_id: string | null;
  created_at: string;
}

function toFeedbackEntry(row: FeedbackRow): FeedbackEntry {
  const base = {
    id: row.id,
    rating: row.rating,
    message: row.message,
    email: row.email,
    route: row.route,
    userAgent: row.user_agent,
    createdAt: row.created_at,
  };
  return row.user_id === null
    ? { ...base, mode: "guest", userId: null }
    : { ...base, mode: "user", userId: row.user_id };
}

export function feedbackRoutes() {
  return new Hono<AppEnv>()
    .post("/feedback", rateLimit("feedback-submit", 30), validateJson(FeedbackSubmitInputSchema), async (c) => {
      const user = sessionUserOf(c);
      const input = c.req.valid("json");
      const userAgent = c.req.header("User-Agent");
      await run(
        c.env.DB,
        `INSERT INTO feedback (id, rating, message, email, route, user_agent, user_id, created_at)
         VALUES ($id, $rating, $message, $email, $route, $user_agent, $user_id, $created_at)`,
        {
          id: newId("fb"),
          rating: input.rating,
          message: input.message,
          email: input.email ?? null,
          route: input.route ?? null,
          user_agent: userAgent ? userAgent.slice(0, USER_AGENT_MAX) : null,
          user_id: user?.id ?? null,
          created_at: nowIso(),
        },
      );
      return c.body(null, 204);
    })
    .get("/admin/feedback", guardAdmin(), validateQuery(FeedbackPageQuerySchema), async (c) => {
      const query = c.req.valid("query");
      const page = await fetchPage(
        (limit, at, after) =>
          all<FeedbackRow>(
            c.env.DB,
            `SELECT id, rating, message, email, route, user_agent, user_id, created_at FROM feedback
             WHERE ($at IS NULL OR (created_at, id) < ($at, $after))
             ORDER BY created_at DESC, id DESC LIMIT $limit`,
            { at, after, limit },
          ),
        query,
        (row) => [row.created_at, row.id],
        toFeedbackEntry,
      );
      const counted = query.cursor
        ? undefined
        : await one<{ total: number }>(c.env.DB, "SELECT COUNT(*) AS total FROM feedback", {});
      return c.json({ ...page, total: counted?.total ?? null });
    });
}
