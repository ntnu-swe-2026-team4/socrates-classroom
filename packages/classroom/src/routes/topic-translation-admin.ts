import { LangSchema } from "@socrates/contract";
import { batchWithAdminAction, fail, guardAdmin, one, requireAdmin, validateJson, validateQuery } from "@socrates/lib";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env";
import { backfillTopicTranslations } from "../services/topic-translation-jobs";
import { enqueueTopicTranslations } from "../services/topic-translation-sql";

const backfillQuery = z.object({
  after: z.string().min(1).max(200).optional(),
  retryFailed: z.enum(["true", "false"]).optional(),
});

const sourceLanguageInput = z.object({ sourceLang: LangSchema, axesLang: LangSchema.optional() });

export function topicTranslationAdminRoutes() {
  return new Hono<AppEnv>()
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
