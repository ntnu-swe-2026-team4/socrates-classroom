import { AdminSystemTopicInputSchema, LangSchema } from "@socrates/contract";
import { batchWithAdminAction, fail, guardAdmin, one, requireAdmin, validateJson, validateQuery } from "@socrates/lib";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import {
  createSystemTopic,
  deleteSystemTopic,
  listSystemTopics,
  retrySystemTopicTranslations,
  updateSystemTopic,
} from "../services/system-topics";
import { backfillTopicTranslations } from "../services/topic-translation-jobs";
import { enqueueTopicTranslations } from "../services/topic-translation-sql";

const backfillQuery = z.object({
  after: z.string().min(1).max(200).optional(),
  retryFailed: z.enum(["true", "false"]).optional(),
});

const sourceLanguageInput = z.object({ sourceLang: LangSchema, axesLang: LangSchema.optional() });

export function topicTranslationAdminRoutes() {
  return new Hono<AppEnv>()
    .get("/admin/topics", guardAdmin(), async (c) => c.json(await listSystemTopics(c.env.DB, requireAdmin(c).id)))
    .post("/admin/topics", guardAdmin(), validateJson(AdminSystemTopicInputSchema), async (c) => {
      const topic = await createSystemTopic(c.env.DB, requireAdmin(c).id, c.req.valid("json"));
      return c.json(topic, 201);
    })
    .patch("/admin/topics/:id", guardAdmin(), validateJson(AdminSystemTopicInputSchema), async (c) => {
      const topic = await updateSystemTopic(c.env.DB, requireAdmin(c).id, c.req.param("id"), c.req.valid("json"));
      return c.json(topic);
    })
    .delete("/admin/topics/:id", guardAdmin(), async (c) => {
      await deleteSystemTopic(c.env.DB, requireAdmin(c).id, c.req.param("id"));
      return c.body(null, 204);
    })
    .post("/admin/topics/:id/retry", guardAdmin(), async (c) => {
      return c.json(await retrySystemTopicTranslations(c.env.DB, requireAdmin(c).id, c.req.param("id")), 202);
    })
    .post("/admin/topics/backfill", guardAdmin(), validateQuery(backfillQuery), async (c) => {
      const { after, retryFailed } = c.req.valid("query");
      const actor = requireAdmin(c);
      return c.json(
        await backfillTopicTranslations(c.env.DB, after ?? "", retryFailed === "true", {
          actorId: actor.id,
          action: "topic_translation.backfill",
          target: "topic_translation_jobs",
          after: { after: after ?? "", retryFailed: retryFailed === "true" },
        }),
        202,
      );
    })
    .post("/admin/topics/:id/source-language", guardAdmin(), validateJson(sourceLanguageInput), async (c) => {
      const id = c.req.param("id");
      const { sourceLang, axesLang } = c.req.valid("json");
      const actor = requireAdmin(c);
      const results = await batchWithAdminAction(
        c.env.DB,
        [
          {
            sql: `UPDATE topics SET source_lang = $sourceLang, axes_source_lang = COALESCE($axesLang, axes_source_lang)
                WHERE id = $id AND source_lang IS NULL`,
            params: { id, sourceLang, axesLang: axesLang ?? null },
          },
          {
            sql: `UPDATE topic_translation_jobs SET status = 'ready', available_at = NULL, last_error = NULL,
                   lease_token = NULL, lease_until = NULL
                WHERE topic_id = $id AND target = 'source' AND status != 'ready'
                  AND EXISTS (SELECT 1 FROM topics WHERE id = $id AND source_lang IS NOT NULL)`,
            params: { id },
          },
          ...enqueueTopicTranslations(id),
        ],
        {
          actorId: actor.id,
          action: "topic_translation.source_language",
          target: `topic:${id}`,
          after: { sourceLang, axesLang: axesLang ?? null },
        },
      );
      const updated = results[0];
      const jobs = results.slice(2, -1);
      if (!updated?.meta.changes) {
        if (!(await one(c.env.DB, "SELECT 1 FROM topics WHERE id = $id", { id }))) fail(404, "not_found");
        fail(409, "conflict");
      }
      return c.json({ queued: jobs.reduce((count, job) => count + job.meta.changes, 0) }, 202);
    });
}
