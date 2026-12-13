import { batchWithAdminAction, fail, one } from "@socrates/lib";
import { z } from "zod";
import {
  createSystemTopic,
  deleteSystemTopic,
  listSystemTopics,
  retrySystemTopicTranslations,
  updateSystemTopic,
} from "../services/system-topics";
import { backfillTopicTranslations } from "../services/topic-translation-jobs";
import { enqueueTopicTranslations } from "../services/topic-translation-sql";
import { requireAdminOf, type ClassroomImplementer } from "./ports";

const backfillQuery = z.object({
  after: z.string().min(1).max(200).optional(),
  retryFailed: z.enum(["true", "false"]).optional(),
});

export function registerAdminTopics(implementer: ClassroomImplementer) {
  const list = implementer.admin.topics.list.handler(async ({ context }) => {
    return listSystemTopics(context.classroomPorts.db, requireAdminOf(context).id);
  });

  const create = implementer.admin.topics.create.handler(async ({ input, context }) => {
    return createSystemTopic(context.classroomPorts.db, requireAdminOf(context).id, input);
  });

  const update = implementer.admin.topics.update.handler(async ({ input, context }) => {
    const { id, ...rest } = input;
    return updateSystemTopic(context.classroomPorts.db, requireAdminOf(context).id, id, rest);
  });

  const remove = implementer.admin.topics.remove.handler(async ({ input, context }) => {
    await deleteSystemTopic(context.classroomPorts.db, requireAdminOf(context).id, input.id);
    return undefined;
  });

  const retry = implementer.admin.topics.retry.handler(async ({ input, context }) => {
    return retrySystemTopicTranslations(context.classroomPorts.db, requireAdminOf(context).id, input.id);
  });

  const backfill = implementer.admin.topics.backfill.handler(async ({ input, context }) => {
    const raw = input ?? Object.fromEntries(new URL(context.url).searchParams);
    const { after, retryFailed } = backfillQuery.parse(raw);
    const actor = requireAdminOf(context);
    return backfillTopicTranslations(context.classroomPorts.db, after ?? "", retryFailed === "true", {
      actorId: actor.id,
      action: "topic_translation.backfill",
      target: "topic_translation_jobs",
      after: { after: after ?? "", retryFailed: retryFailed === "true" },
    });
  });

  const setSourceLanguage = implementer.admin.topics.setSourceLanguage.handler(async ({ input, context }) => {
    const { id, sourceLang, axesLang } = input;
    const actor = requireAdminOf(context);
    const db = context.classroomPorts.db;
    const results = await batchWithAdminAction(
      db,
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
      if (!(await one(db, "SELECT 1 FROM topics WHERE id = $id", { id }))) fail(404, "not_found");
      fail(409, "conflict");
    }
    return { queued: jobs.reduce((count, job) => count + job.meta.changes, 0) };
  });

  return { list, create, update, remove, retry, backfill, setSourceLanguage };
}
