import type { Axis, Lang } from "@socrates/contract";
import { batch, fail, nowIso, one, run, uniqueViolationColumns, type SqlEntry } from "@socrates/lib";
import { localizedTopicOf, serializeAxes, type TopicRow } from "./members";
import { invalidateTopicTranslations, enqueueTopicTranslations } from "./topic-translation-sql";
import { topicScope } from "./topic-visibility";

export interface TopicUpdateFields {
  title: string;
  statement: string;
  summary?: string | null;
  prompts: string[];
  axes: Axis[];
  sourceLang?: Lang | null;
  axesLang?: Lang | null;
}

type TopicContent = Pick<
  TopicRow,
  "title" | "statement" | "summary" | "prompts" | "axes" | "source_lang" | "axes_source_lang"
>;

const CONTENT_COLUMNS = [
  "title",
  "statement",
  "summary",
  "prompts",
  "axes",
  "source_lang",
  "axes_source_lang",
] as const;

function contentWhere(prefix: "old" | "new", id: string, content: TopicContent): SqlEntry {
  const columns = CONTENT_COLUMNS.map((column) => `${column} IS $${prefix}_${column}`).join(" AND ");
  return {
    sql: `id = $${prefix}_id AND deleted_at IS NULL AND ${columns}`,
    params: {
      [`${prefix}_id`]: id,
      [`${prefix}_title`]: content.title,
      [`${prefix}_statement`]: content.statement,
      [`${prefix}_summary`]: content.summary,
      [`${prefix}_prompts`]: content.prompts,
      [`${prefix}_axes`]: content.axes,
      [`${prefix}_source_lang`]: content.source_lang,
      [`${prefix}_axes_source_lang`]: content.axes_source_lang,
    },
  };
}

function existsGuard(where: SqlEntry): SqlEntry {
  return { sql: `EXISTS (SELECT 1 FROM topics WHERE ${where.sql})`, params: where.params };
}

async function authorizeTopicEdit(
  db: NonNullable<Parameters<typeof one>[0]>,
  id: string,
  userId: string,
): Promise<TopicRow> {
  const row = await one<TopicRow>(db, "SELECT * FROM topics WHERE id = $id", { id });
  if (!row || row.deleted_at !== null) fail(404, "not_found");
  const scope = topicScope(row);
  if (scope === "system") fail(403, "forbidden");
  if (scope === "personal") {
    if (row.owner_id !== userId) fail(403, "forbidden");
    return row;
  }
  const room = await one<{ teacher_id: string }>(db, "SELECT teacher_id FROM classrooms WHERE id = $cid", {
    cid: row.classroom_id,
  });
  if (!room || room.teacher_id !== userId) fail(403, "forbidden");
  return row;
}

export async function updateTopic(
  ctx: Parameters<typeof localizedTopicOf>[0],
  id: string,
  userId: string,
  input: TopicUpdateFields,
) {
  const row = await authorizeTopicEdit(ctx.env.DB, id, userId);
  const summary = input.summary?.trim() ? input.summary.trim() : null;
  const content: TopicContent = {
    title: input.title,
    statement: input.statement,
    summary,
    prompts: JSON.stringify(input.prompts),
    axes: serializeAxes(input.axes),
    source_lang: input.sourceLang === undefined ? row.source_lang : input.sourceLang,
    axes_source_lang:
      input.axes.length === 0 ? null : input.axesLang === undefined ? row.axes_source_lang : input.axesLang,
  };
  const oldContent: TopicContent = {
    title: row.title,
    statement: row.statement,
    summary: row.summary,
    prompts: row.prompts,
    axes: row.axes,
    source_lang: row.source_lang,
    axes_source_lang: row.axes_source_lang,
  };
  if (CONTENT_COLUMNS.every((column) => oldContent[column] === content[column])) {
    return localizedTopicOf(ctx, id);
  }
  const oldWhere = contentWhere("old", id, oldContent);
  const newWhere = contentWhere("new", id, content);
  const oldGuard = existsGuard(oldWhere);
  const newGuard = existsGuard(newWhere);
  const invalidations = invalidateTopicTranslations(id, oldGuard);
  const update: SqlEntry = {
    sql: `UPDATE topics
      SET title = $new_title, statement = $new_statement, summary = $new_summary, prompts = $new_prompts,
          axes = $new_axes, source_lang = $new_source_lang, axes_source_lang = $new_axes_source_lang
      WHERE ${oldWhere.sql}`,
    params: { ...oldWhere.params, ...newWhere.params },
  };
  const results = await batch(ctx.env.DB, [...invalidations, update, ...enqueueTopicTranslations(id, newGuard)]).catch(
    (error: unknown) => {
      if (uniqueViolationColumns(error).some(([table]) => table === "topics")) fail(409, "conflict");
      throw error;
    },
  );
  if (!results[invalidations.length]?.meta.changes) fail(409, "conflict");
  return localizedTopicOf(ctx, id);
}

export async function deleteTopic(
  db: NonNullable<Parameters<typeof one>[0]>,
  id: string,
  userId: string,
): Promise<void> {
  await authorizeTopicEdit(db, id, userId);
  await run(db, "UPDATE topics SET deleted_at = $at WHERE id = $id", { id, at: nowIso() });
}
