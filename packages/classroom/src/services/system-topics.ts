import {
  type AdminSystemTopic,
  type AdminSystemTopicInput,
  LANGUAGES,
  type Lang,
  LangSchema,
  type TranslationStatus,
} from "@socrates/contract";
import { adminActionEntry, all, batch, type Db, fail, newId, nowIso, one, type SqlEntry } from "@socrates/lib";
import { parsePrompts, serializeAxes, type TopicRow, topicTranslationStatus } from "./members";
import { snapshotReferencedSystemTopic } from "./system-topic-history";
import { enqueueTopicTranslations, invalidateTopicTranslations, retryTopicTranslations } from "./topic-translation-sql";
import { topicPoolSql, topicScope } from "./topic-visibility";

interface SystemTopicRow extends TopicRow {
  lang: Lang;
  has_text: 0 | 1;
  has_axes: 0 | 1;
  job_status: string | null;
}

const TOPIC_CONTENT_COLUMNS = [
  "title",
  "statement",
  "summary",
  "prompts",
  "axes",
  "source_lang",
  "axes_source_lang",
] as const;
type TopicContent = Pick<TopicRow, (typeof TOPIC_CONTENT_COLUMNS)[number]>;

const AFTER_WRITE = { sql: "changes() > 0" };

function activeSystemTopic(id: string, actorId: string): SqlEntry {
  const pool = topicPoolSql(["system"], { userId: actorId });
  return { sql: `topics.id = $id AND ${pool.sql}`, params: { ...pool.params, id } };
}

function selectSystemTopics(where: SqlEntry): SqlEntry {
  return {
    sql: `SELECT topics.*, language.value AS lang, v.title IS NOT NULL AS has_text, v.axes IS NOT NULL AS has_axes,
      j.status AS job_status
      FROM topics CROSS JOIN json_each($langs) AS language
      LEFT JOIN topic_translations v ON v.topic_id = topics.id AND v.lang = language.value
      LEFT JOIN topic_translation_jobs j ON j.topic_id = topics.id
        AND j.target = CASE WHEN topics.source_lang IS NULL THEN 'source' ELSE language.value END
      WHERE ${where.sql}
      ORDER BY topics.created_at, topics.id`,
    params: { ...where.params, langs: JSON.stringify(LangSchema.options) },
  };
}

function systemTopicsFromRows(rows: SystemTopicRow[]): AdminSystemTopic[] {
  const topics = new Map<string, AdminSystemTopic>();
  for (const row of rows) {
    let topic = topics.get(row.id);
    if (!topic) {
      topic = {
        ...parsePrompts(row),
        classroomId: null,
        translationStatuses: Object.fromEntries(
          LANGUAGES.map(({ lang }) => [lang, "unqueued" satisfies TranslationStatus]),
        ) as Record<Lang, TranslationStatus>,
      };
      topics.set(row.id, topic);
    }
    topic.translationStatuses[row.lang] =
      topicTranslationStatus(topic, row.lang, row.has_text === 1, row.has_axes === 1, row.job_status) ?? "unqueued";
  }
  return [...topics.values()];
}

function topicContent(input: AdminSystemTopicInput): TopicContent {
  const axes = input.axes ?? [];
  return {
    title: input.title,
    statement: input.statement,
    summary: input.summary || null,
    prompts: JSON.stringify(input.prompts),
    axes: serializeAxes(axes),
    source_lang: input.sourceLang ?? null,
    axes_source_lang: axes.length ? (input.axesSourceLang ?? null) : null,
  };
}

function topicAuditContent(topic: TopicContent): Record<string, unknown> {
  return {
    title: topic.title,
    statement: topic.statement,
    summary: topic.summary,
    prompts: JSON.parse(topic.prompts),
    axes: JSON.parse(topic.axes),
    sourceLang: topic.source_lang,
    axesSourceLang: topic.axes_source_lang,
  };
}

function hasActiveTopic(where: SqlEntry): SqlEntry {
  return { sql: `EXISTS (SELECT 1 FROM topics WHERE ${where.sql})`, params: where.params };
}

export async function listSystemTopics(db: Db, actorId: string): Promise<AdminSystemTopic[]> {
  const read = selectSystemTopics(topicPoolSql(["system"], { userId: actorId }));
  return systemTopicsFromRows(await all<SystemTopicRow>(db, read.sql, read.params));
}

export async function createSystemTopic(
  db: Db,
  actorId: string,
  input: AdminSystemTopicInput,
): Promise<AdminSystemTopic> {
  const id = newId("t_");
  const content = topicContent(input);
  const result = await batch<SystemTopicRow>(db, [
    {
      sql: `INSERT INTO topics (id, owner_id, classroom_id, title, statement, summary, prompts, axes,
        source_lang, axes_source_lang, created_at)
        VALUES ($id, NULL, NULL, $title, $statement, $summary, $prompts, $axes, $source_lang, $axes_source_lang, $at)`,
      params: { id, ...content, at: nowIso() },
    },
    ...enqueueTopicTranslations(id),
    adminActionEntry({
      actorId,
      action: "system_topic.create",
      target: `topic:${id}`,
      after: topicAuditContent(content),
    }),
    selectSystemTopics(activeSystemTopic(id, actorId)),
  ]);
  const topic = systemTopicsFromRows(result.at(-1)?.results ?? [])[0];
  if (!topic) fail(500, "internal_error");
  return topic;
}

export async function updateSystemTopic(
  db: Db,
  actorId: string,
  id: string,
  input: AdminSystemTopicInput,
): Promise<AdminSystemTopic> {
  const active = activeSystemTopic(id, actorId);
  const read = selectSystemTopics(active);
  const currentRows = await all<SystemTopicRow>(db, read.sql, read.params);
  const current = currentRows[0];
  if (!current) fail(404, "not_found");
  const content = topicContent(input);
  if (TOPIC_CONTENT_COLUMNS.every((column) => current[column] === content[column])) {
    const topic = systemTopicsFromRows(currentRows)[0];
    if (!topic) fail(500, "internal_error");
    return topic;
  }

  const unchanged = hasActiveTopic({
    sql: `${active.sql} AND ${TOPIC_CONTENT_COLUMNS.map((column) => `${column} IS $old_${column}`).join(" AND ")}`,
    params: {
      ...active.params,
      ...Object.fromEntries(TOPIC_CONTENT_COLUMNS.map((column) => [`old_${column}`, current[column]])),
    },
  });
  const beforeUpdate = [
    adminActionEntry(
      {
        actorId,
        action: "system_topic.update",
        target: `topic:${id}`,
        before: topicAuditContent(current),
        after: topicAuditContent(content),
      },
      unchanged,
    ),
    ...snapshotReferencedSystemTopic(id, unchanged),
    ...invalidateTopicTranslations(id, unchanged),
  ];
  const results = await batch<SystemTopicRow>(db, [
    ...beforeUpdate,
    {
      sql: `UPDATE topics SET title = $title, statement = $statement, summary = $summary, prompts = $prompts,
        axes = $axes, source_lang = $source_lang, axes_source_lang = $axes_source_lang
        WHERE id = $id AND ${unchanged.sql}`,
      params: { ...unchanged.params, id, ...content },
    },
    ...enqueueTopicTranslations(id, AFTER_WRITE),
    read,
  ]);
  const topic = systemTopicsFromRows(results.at(-1)?.results ?? [])[0];
  if (!topic) fail(404, "not_found");
  if (!results[beforeUpdate.length]?.meta.changes) fail(409, "conflict");
  return topic;
}

export async function deleteSystemTopic(db: Db, actorId: string, id: string): Promise<void> {
  const existing = await one<TopicRow>(db, "SELECT * FROM topics WHERE id = $id", { id });
  if (!existing || topicScope(existing) !== "system") fail(404, "not_found");
  const at = nowIso();
  const content = topicAuditContent(existing);
  await batch(db, [
    { sql: "UPDATE topics SET deleted_at = $at WHERE id = $id AND deleted_at IS NULL", params: { at, id } },
    adminActionEntry(
      {
        actorId,
        action: "system_topic.delete",
        target: `topic:${id}`,
        before: content,
        after: { ...content, deletedAt: at },
      },
      AFTER_WRITE,
    ),
  ]);
}

export async function retrySystemTopicTranslations(db: Db, actorId: string, id: string): Promise<{ queued: number }> {
  const active = activeSystemTopic(id, actorId);
  const results = await batch(db, [
    ...retryTopicTranslations(id, hasActiveTopic(active)),
    adminActionEntry({ actorId, action: "system_topic.retry", target: `topic:${id}` }, AFTER_WRITE),
    { sql: `SELECT 1 FROM topics WHERE ${active.sql}`, params: active.params },
  ]);
  if (!results.at(-1)?.results?.length) fail(404, "not_found");
  return { queued: results[0]?.meta.changes ?? 0 };
}
