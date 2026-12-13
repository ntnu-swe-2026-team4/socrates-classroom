import { AdminSystemTopicInputSchema, type AdminSystemTopic } from "@socrates/contract";
import { batchWithAdminAction, fail, one } from "@socrates/lib";
import { z } from "zod";
import type { RestContext } from "@socrates/contract/orpc";
import {
  createSystemTopic,
  deleteSystemTopic,
  listSystemTopics,
  retrySystemTopicTranslations,
  updateSystemTopic,
} from "../services/system-topics";
import { backfillTopicTranslations } from "../services/topic-translation-jobs";
import { enqueueTopicTranslations } from "../services/topic-translation-sql";
import type { ClassroomPorts } from "./ports";
import { requireAdminOf } from "./ports";

function requireAdminOfContext(context: RestContext) {
  return requireAdminOf(context);
}

const backfillQuery = z.object({
  after: z.string().min(1).max(200).optional(),
  retryFailed: z.enum(["true", "false"]).optional(),
});

const sourceLanguageInput = z.object({
  sourceLang: z.enum(["zh", "en", "es"]),
  axesLang: z.enum(["zh", "en", "es"]).optional(),
});

/** Structural surface of the classroom implementer this module needs. */
interface AdminTopicsImplementer {
  admin: {
    topics: {
      list: { handler(h: (options: { input: unknown }) => unknown): unknown };
      create: { handler(h: (options: { input: unknown }) => unknown): unknown };
      update: { handler(h: (options: { input: unknown }) => unknown): unknown };
      remove: { handler(h: (options: { input: unknown }) => unknown): unknown };
      retry: { handler(h: (options: { input: unknown }) => unknown): unknown };
      backfill: { handler(h: (options: { input: unknown }) => unknown): unknown };
      setSourceLanguage: { handler(h: (options: { input: unknown }) => unknown): unknown };
    };
  };
}

export function registerAdminTopics<I extends AdminTopicsImplementer>(
  implementer: I,
  ports: ClassroomPorts,
  context: RestContext,
) {
  const list = implementer.admin.topics.list.handler(async (): Promise<AdminSystemTopic[]> => {
    return listSystemTopics(ports.db, requireAdminOfContext(context).id);
  });

  const create = implementer.admin.topics.create.handler(async ({ input }): Promise<AdminSystemTopic> => {
    const parsed = AdminSystemTopicInputSchema.parse(input);
    return createSystemTopic(ports.db, requireAdminOfContext(context).id, parsed);
  });

  const update = implementer.admin.topics.update.handler(async ({ input }): Promise<AdminSystemTopic> => {
    const { id, ...rest } = AdminSystemTopicInputSchema.extend({ id: z.string() }).parse(input);
    return updateSystemTopic(ports.db, requireAdminOfContext(context).id, id, rest);
  });

  const remove = implementer.admin.topics.remove.handler(async ({ input }) => {
    const { id } = z.object({ id: z.string() }).parse(input);
    await deleteSystemTopic(ports.db, requireAdminOfContext(context).id, id);
    return undefined;
  });

  const retry = implementer.admin.topics.retry.handler(async ({ input }) => {
    const { id } = z.object({ id: z.string() }).parse(input);
    return retrySystemTopicTranslations(ports.db, requireAdminOfContext(context).id, id);
  });

  const backfill = implementer.admin.topics.backfill.handler(async ({ input }) => {
    const query = input ?? Object.fromEntries(new URL(context.request.url).searchParams);
    const { after, retryFailed } = backfillQuery.parse(query);
    const actor = requireAdminOfContext(context);
    return backfillTopicTranslations(ports.db, after ?? "", retryFailed === "true", {
      actorId: actor.id,
      action: "topic_translation.backfill",
      target: "topic_translation_jobs",
      after: { after: after ?? "", retryFailed: retryFailed === "true" },
    });
  });

  const setSourceLanguage = implementer.admin.topics.setSourceLanguage.handler(async ({ input }) => {
    const { id, sourceLang, axesLang } = sourceLanguageInput.extend({ id: z.string() }).parse(input);
    const actor = requireAdminOfContext(context);
    const results = await batchWithAdminAction(
      ports.db,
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
      if (!(await one(ports.db, "SELECT 1 FROM topics WHERE id = $id", { id }))) fail(404, "not_found");
      fail(409, "conflict");
    }
    return { queued: jobs.reduce((count, job) => count + job.meta.changes, 0) };
  });

  return {
    list: list as ReturnType<I["admin"]["topics"]["list"]["handler"]>,
    create: create as ReturnType<I["admin"]["topics"]["create"]["handler"]>,
    update: update as ReturnType<I["admin"]["topics"]["update"]["handler"]>,
    remove: remove as ReturnType<I["admin"]["topics"]["remove"]["handler"]>,
    retry: retry as ReturnType<I["admin"]["topics"]["retry"]["handler"]>,
    backfill: backfill as ReturnType<I["admin"]["topics"]["backfill"]["handler"]>,
    setSourceLanguage: setSourceLanguage as ReturnType<I["admin"]["topics"]["setSourceLanguage"]["handler"]>,
  };
}
