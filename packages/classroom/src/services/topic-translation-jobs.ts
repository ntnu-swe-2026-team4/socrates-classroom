import { profileTextOf, runProfile } from "@socrates/agent/agents/profiles";
import {
  coerceLang,
  coerceLangOrNull,
  type Lang,
  LangSchema,
  type Topic,
  TopicAxesInputSchema,
  TopicCreateInputSchema,
} from "@socrates/contract";
import { all, batch, type Db, one, run, type SqlEntry } from "@socrates/lib/d1";
import { batchWithAdminAction, isAnonymousUser, type AdminActionEntry } from "@socrates/lib";
import { z } from "zod";
import type { ClassroomEnv } from "../env";
import { CLASSROOM_PROFILES, openClassroomHarness } from "../profiles";
import { enqueueRequestedTranslations, enqueueTopicTranslations } from "./topic-translation-sql";

const JOBS_PER_TICK = 4;
const MAX_ATTEMPTS = 3;
const LEASE_MS = 16 * 60_000;
const REQUEST_LEASE_MS = 35_000;
const FAILURE_COOLDOWN_MS = 60 * 60_000;
const BACKFILL_PAGE_SIZE = 25;
const INITIAL_BACKOFF_MS = 60_000;

const detectedLanguage = LangSchema.nullable();
const detectionSchema = z.strictObject({ sourceLang: detectedLanguage, axesSourceLang: detectedLanguage });
const translatedText = TopicCreateInputSchema.pick({ title: true, statement: true, prompts: true })
  .extend({
    summary: z.string().trim().min(1).max(500).nullable(),
  })
  .strict();
const translatedTopic = translatedText.extend({ axes: TopicAxesInputSchema });
const translatedAxes = z.strictObject({ axes: TopicAxesInputSchema });

interface ClaimedJob {
  topic_id: string;
  target: Lang | "source";
  attempts: number;
  lease_token: string;
}

interface SourceTopic {
  teacher_id: string | null;
  source_lang: Lang | null;
  axes_source_lang: Lang | null;
  title: string;
  statement: string;
  summary: string | null;
  prompts: string;
  axes: string;
  translated_title: string | null;
  translated_axes: string | null;
}

type TranslationFailure = "invalid_output" | "profile_failed";

class TranslationError extends Error {
  constructor(readonly code: TranslationFailure) {
    super(code);
  }
}

export async function backfillTopicTranslations(db: Db, after: string, retryFailed: boolean, audit?: AdminActionEntry) {
  const rows = await all<{ id: string }>(
    db,
    `SELECT t.id FROM topics t WHERE t.id > $after
      AND (t.deleted_at IS NULL OR EXISTS (SELECT 1 FROM activities a WHERE a.topic_id = t.id))
      ORDER BY t.id LIMIT $limit`,
    { after, limit: BACKFILL_PAGE_SIZE + 1 },
  );
  const ids = rows.slice(0, BACKFILL_PAGE_SIZE).map(({ id }) => id);
  const nextCursor = rows.length > BACKFILL_PAGE_SIZE ? (ids.at(-1) ?? null) : null;
  if (ids.length === 0) return { scanned: 0, queued: 0, retried: 0, nextCursor };

  const enqueue = ids.flatMap((id) => enqueueTopicTranslations(id));
  const work = retryFailed
    ? [
        ...enqueue,
        {
          sql: `UPDATE topic_translation_jobs SET status = 'pending', attempts = 0, available_at = $at, last_error = NULL
              WHERE status = 'failed' AND topic_id IN (SELECT value FROM json_each($ids))`,
          params: { at: Date.now(), ids: JSON.stringify(ids) },
        },
      ]
    : enqueue;
  const result = await (audit ? batchWithAdminAction(db, work, audit) : batch(db, work));
  return {
    scanned: ids.length,
    queued: result.slice(0, enqueue.length).reduce((count, item) => count + item.meta.changes, 0),
    retried: retryFailed ? (result.at(-1)?.meta.changes ?? 0) : 0,
    nextCursor,
  };
}

interface RequestedTranslations {
  ids: string[];
  lang: Lang;
}

interface ClaimedJobRow extends Omit<ClaimedJob, "target"> {
  target: string;
}

async function claimJobs(db: Db, scope?: RequestedTranslations): Promise<ClaimedJob[]> {
  const at = Date.now();
  const rows = await all<ClaimedJobRow>(
    db,
    `UPDATE topic_translation_jobs
        SET status = 'running', attempts = attempts + 1, available_at = NULL,
            lease_token = $token, lease_until = $until
      WHERE (topic_id, target) IN (
        SELECT topic_id, target FROM topic_translation_jobs
        WHERE attempts < $cap AND ((status = 'pending' AND available_at <= $at) OR (status = 'running' AND lease_until <= $at))
        ${scope ? "AND topic_id IN (SELECT value FROM json_each($ids)) AND target IN ('source', $lang)" : ""}
        ORDER BY COALESCE(available_at, lease_until), topic_id, target LIMIT $limit
      ) RETURNING topic_id, target, attempts, lease_token`,
    {
      at,
      cap: MAX_ATTEMPTS,
      token: crypto.randomUUID(),
      until: at + (scope ? REQUEST_LEASE_MS : LEASE_MS),
      ids: JSON.stringify(scope?.ids),
      lang: scope?.lang,
      limit: scope ? JOBS_PER_TICK : 1,
    },
  );
  return rows.map((row) => ({
    topic_id: row.topic_id,
    target: row.target === "source" ? "source" : coerceLang(row.target),
    attempts: row.attempts,
    lease_token: row.lease_token,
  }));
}

function jobKey(job: ClaimedJob) {
  return { id: job.topic_id, target: job.target, token: job.lease_token };
}

const ownsLeaseSql = `SELECT 1 FROM topic_translation_jobs
  WHERE topic_id = $id AND target = $target AND status = 'running' AND lease_token = $token`;

async function profileJson(env: ClassroomEnv, teacherId: string | null, input: object): Promise<unknown> {
  let text: string;
  try {
    const platformOnly = teacherId !== null && (await isAnonymousUser(env.DB, teacherId));
    const { harness, endpoint } = await openClassroomHarness(env, "topic-translate");
    text = profileTextOf(
      await runProfile(
        harness,
        endpoint,
        CLASSROOM_PROFILES["topic-translate"],
        JSON.stringify(input),
        platformOnly ? null : teacherId,
        platformOnly ? { platformOnly: true } : {},
      ),
    );
  } catch {
    throw new TranslationError("profile_failed");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new TranslationError("invalid_output");
  }
}

function originalText(topic: SourceTopic) {
  return {
    title: topic.title,
    statement: topic.statement,
    summary: topic.summary?.trim() ? topic.summary : null,
    prompts: z.array(z.string()).parse(JSON.parse(topic.prompts)),
  };
}

function originalAxes(topic: SourceTopic) {
  return TopicAxesInputSchema.parse(JSON.parse(topic.axes));
}

async function detectSource(env: ClassroomEnv, job: ClaimedJob, source: SourceTopic): Promise<SqlEntry[]> {
  if (source.source_lang !== null) return enqueueTopicTranslations(job.topic_id);

  const axes = originalAxes(source);
  const output = detectionSchema.safeParse(
    await profileJson(env, source.teacher_id, {
      operation: "detect",
      topic: originalText(source),
      ...(axes.length && source.axes_source_lang === null ? { axes } : {}),
    }),
  );
  if (
    !output.success ||
    output.data.sourceLang === null ||
    (axes.length && !source.axes_source_lang && !output.data.axesSourceLang)
  ) {
    throw new TranslationError("invalid_output");
  }
  return [
    {
      sql: `UPDATE topics SET source_lang = $source, axes_source_lang = COALESCE(axes_source_lang, $axes)
          WHERE id = $id AND source_lang IS NULL AND EXISTS (${ownsLeaseSql})`,
      params: { ...jobKey(job), source: output.data.sourceLang, axes: axes.length ? output.data.axesSourceLang : null },
    },
    ...enqueueTopicTranslations(job.topic_id),
  ];
}

async function translate(env: ClassroomEnv, job: ClaimedJob, target: Lang, source: SourceTopic): Promise<SqlEntry[]> {
  if (source.source_lang === null) throw new TranslationError("invalid_output");
  const topic = target !== source.source_lang && source.translated_title === null ? originalText(source) : null;
  const axesLanguage = source.axes_source_lang ?? source.source_lang;
  const axes = target !== axesLanguage && source.translated_axes === null ? originalAxes(source) : [];
  const needsAxes = axes.length > 0;
  if (!topic && !needsAxes) return [];

  const output = await profileJson(env, source.teacher_id, {
    operation: "translate",
    targetLang: target,
    ...(topic ? { sourceLang: source.source_lang, topic } : {}),
    ...(needsAxes ? { axesSourceLang: axesLanguage, axes } : {}),
  });
  const schema = topic ? (needsAxes ? translatedTopic : translatedText) : translatedAxes;
  const parsed = schema.safeParse(output);
  if (!parsed.success) throw new TranslationError("invalid_output");
  const data = parsed.data;
  const text = "title" in data ? data : null;
  const translated = "axes" in data ? data.axes : null;
  if (
    text &&
    topic &&
    (text.prompts.length !== topic.prompts.length || (text.summary === null) !== (topic.summary === null))
  ) {
    throw new TranslationError("invalid_output");
  }
  if (translated && translated.length !== axes.length) throw new TranslationError("invalid_output");

  return [
    {
      sql: `INSERT INTO topic_translations (topic_id, lang, title, statement, summary, prompts, axes)
          SELECT $id, $target, $title, $statement, $summary, $prompts, $axes WHERE EXISTS (${ownsLeaseSql})
          ON CONFLICT (topic_id, lang) DO UPDATE SET
            title = COALESCE(topic_translations.title, excluded.title),
            statement = COALESCE(topic_translations.statement, excluded.statement),
            summary = COALESCE(topic_translations.summary, excluded.summary),
            prompts = COALESCE(topic_translations.prompts, excluded.prompts),
            axes = COALESCE(topic_translations.axes, excluded.axes)`,
      params: {
        ...jobKey(job),
        title: text?.title ?? null,
        statement: text?.statement ?? null,
        summary: text?.summary ?? null,
        prompts: text ? JSON.stringify(text.prompts) : null,
        axes: translated ? JSON.stringify(translated) : null,
      },
    },
  ];
}

async function failJob(db: Db, job: ClaimedJob, code: TranslationFailure) {
  const retry = job.attempts < MAX_ATTEMPTS;
  await run(
    db,
    `UPDATE topic_translation_jobs
        SET status = $status, available_at = $at, last_error = $code, lease_token = NULL, lease_until = NULL
      WHERE topic_id = $id AND target = $target AND status = 'running' AND lease_token = $token`,
    {
      ...jobKey(job),
      status: retry ? "pending" : "failed",
      at: Date.now() + (retry ? INITIAL_BACKOFF_MS * 2 ** (job.attempts - 1) : FAILURE_COOLDOWN_MS),
      code,
    },
  );
}

type SourceTopicRow = Omit<SourceTopic, "source_lang" | "axes_source_lang"> & {
  source_lang: unknown;
  axes_source_lang: unknown;
};

async function processJob(env: ClassroomEnv, job: ClaimedJob): Promise<void> {
  const row = await one<SourceTopicRow>(
    env.DB,
    `SELECT COALESCE(t.owner_id, c.teacher_id) AS teacher_id, t.source_lang, t.axes_source_lang,
            t.title, t.statement, t.summary, t.prompts, t.axes, v.title AS translated_title, v.axes AS translated_axes
     FROM topics t LEFT JOIN classrooms c ON c.id = t.classroom_id
     LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = $target
     WHERE t.id = $id`,
    jobKey(job),
  );
  if (!row) return;
  const source: SourceTopic = {
    ...row,
    source_lang: coerceLangOrNull(row.source_lang),
    axes_source_lang: coerceLangOrNull(row.axes_source_lang),
  };

  let writes: SqlEntry[];
  try {
    writes =
      job.target === "source" ? await detectSource(env, job, source) : await translate(env, job, job.target, source);
  } catch (error) {
    const code = error instanceof TranslationError ? error.code : "invalid_output";
    await failJob(env.DB, job, code);
    return;
  }
  await batch(env.DB, [
    ...writes,
    {
      sql: `UPDATE topic_translation_jobs SET status = 'ready', available_at = NULL, last_error = NULL,
          lease_token = NULL, lease_until = NULL
          WHERE topic_id = $id AND target = $target AND status = 'running' AND lease_token = $token`,
      params: jobKey(job),
    },
  ]);
}

async function processRequestedTranslations(env: ClassroomEnv, scope: RequestedTranslations) {
  const jobs = await claimJobs(env.DB, scope);
  await Promise.all(
    jobs.map(async (job) => {
      await processJob(env, job);
      if (job.target !== "source") return;
      const [translation] = await claimJobs(env.DB, { ids: [job.topic_id], lang: scope.lang });
      if (translation) await processJob(env, translation);
    }),
  );
}

export interface TopicTranslationContext {
  readonly env: ClassroomEnv;
  readonly lang: Lang;
  readonly waitUntil?: (promise: Promise<unknown>) => void;
}

export function topicTranslationsFor(ctx: TopicTranslationContext) {
  const { env, lang, waitUntil } = ctx;
  const missing = new Set<string>();
  const due = new Set<string>();
  return {
    lang,
    request(
      id: string,
      status: Topic["translationStatus"],
      availableAt: number,
    ): NonNullable<Topic["translationStatus"]> {
      if (status === "ready") return status;
      if (availableAt > Date.now()) return status === "failed" ? "failed" : "pending";
      if (status !== "pending") missing.add(id);
      due.add(id);
      return "pending";
    },
    async start() {
      if (due.size === 0) return;
      if (missing.size) await batch(env.DB, enqueueRequestedTranslations([...missing], lang));
      const work = processRequestedTranslations(env, { ids: [...due], lang });
      if (waitUntil) waitUntil(work);
      else await work;
    },
  };
}

export type TopicTranslationRequest = ReturnType<typeof topicTranslationsFor>;

export async function processTopicTranslationJobs(env: ClassroomEnv): Promise<void> {
  await run(
    env.DB,
    `UPDATE topic_translation_jobs SET status = 'failed', available_at = $retryAt, last_error = 'lease_expired',
          lease_token = NULL, lease_until = NULL
     WHERE status = 'running' AND attempts >= $cap AND lease_until <= $at`,
    { cap: MAX_ATTEMPTS, at: Date.now(), retryAt: Date.now() + FAILURE_COOLDOWN_MS },
  );
  for (let processed = 0; processed < JOBS_PER_TICK; processed += 1) {
    const [job] = await claimJobs(env.DB);
    if (!job) return;
    await processJob(env, job);
  }
}
