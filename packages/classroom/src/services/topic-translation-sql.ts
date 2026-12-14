import { LANG_CODES, type Lang } from "@socrates/contract";
import type { SqlEntry } from "@socrates/lib";

type Schedule =
  | { kind: "enqueue" | "retry"; topicId: string; condition?: SqlEntry }
  | { kind: "request"; topicIds: readonly string[]; lang: Lang };

const requeue =
  "DO UPDATE SET status = 'pending', attempts = 0, available_at = excluded.available_at, last_error = NULL";
const onConflict = {
  enqueue: "DO NOTHING",
  retry: `${requeue} WHERE topic_translation_jobs.status = 'failed'`,
  request: `${requeue} WHERE topic_translation_jobs.status = 'ready' OR
    (topic_translation_jobs.status = 'failed' AND COALESCE(topic_translation_jobs.available_at, 0) <= excluded.available_at)`,
};

const TARGET_LANGS = LANG_CODES.map((lang) => `('${lang}')`).join(", ");

function scheduleTopicTranslations(schedule: Schedule): SqlEntry[] {
  const scope =
    schedule.kind === "request"
      ? {
          sql: "t.id IN (SELECT value FROM json_each($translationTopicIds)) AND targets.lang IN ('source', $translationLang)",
          params: { translationTopicIds: JSON.stringify(schedule.topicIds), translationLang: schedule.lang },
        }
      : { sql: "t.id = $translationTopicId", params: { translationTopicId: schedule.topicId } };
  const condition = schedule.kind === "request" ? undefined : schedule.condition;
  return [
    {
      sql: `WITH targets(lang) AS (VALUES ('source'), ${TARGET_LANGS})
      INSERT INTO topic_translation_jobs (topic_id, target, status, available_at)
      SELECT t.id, targets.lang, 'pending', $translationAt
      FROM topics t CROSS JOIN targets
      LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = targets.lang
      WHERE ${scope.sql} AND (
        (t.source_lang IS NULL AND targets.lang = 'source') OR
        (t.source_lang IS NOT NULL AND targets.lang != 'source' AND (
          (targets.lang != t.source_lang AND v.title IS NULL) OR
          (t.axes != '[]' AND targets.lang != COALESCE(t.axes_source_lang, t.source_lang) AND v.axes IS NULL)
        ))
      ) ${condition ? `AND (${condition.sql})` : ""}
      ON CONFLICT (topic_id, target) ${onConflict[schedule.kind]}`,
      params: { ...condition?.params, ...scope.params, translationAt: Date.now() },
    },
  ];
}

export function enqueueTopicTranslations(topicId: string, condition?: SqlEntry): SqlEntry[] {
  return scheduleTopicTranslations({ kind: "enqueue", topicId, condition });
}

export function retryTopicTranslations(topicId: string, condition?: SqlEntry): SqlEntry[] {
  return scheduleTopicTranslations({ kind: "retry", topicId, condition });
}

export function enqueueRequestedTranslations(topicIds: readonly string[], lang: Lang): SqlEntry[] {
  return scheduleTopicTranslations({ kind: "request", topicIds, lang });
}

export function invalidateTopicTranslations(topicId: string, condition: SqlEntry): SqlEntry[] {
  const params = { ...condition.params, translationTopicId: topicId };
  return [
    {
      sql: `DELETE FROM topic_translation_jobs WHERE topic_id = $translationTopicId AND (${condition.sql})`,
      params,
    },
    {
      sql: `DELETE FROM topic_translations WHERE topic_id = $translationTopicId AND (${condition.sql})`,
      params,
    },
  ];
}

export function inheritTopicTranslations(topicId: string, sourceId: string, keepAxes: boolean): SqlEntry {
  return {
    sql: `INSERT INTO topic_translations (topic_id, lang, title, statement, summary, prompts, axes)
      SELECT $topicId, lang, title, statement, summary, prompts, CASE WHEN $keepAxes THEN axes END
      FROM topic_translations
      WHERE topic_id = $sourceId AND ($keepAxes OR title IS NOT NULL)
        AND EXISTS (SELECT 1 FROM topics WHERE id = $topicId)`,
    params: { topicId, sourceId, keepAxes: keepAxes ? 1 : 0 },
  };
}
