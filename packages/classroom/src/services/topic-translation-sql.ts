import type { SqlEntry } from "@socrates/lib";

function scheduleTopicTranslations(topicId: string, retryFailed: boolean, condition?: SqlEntry): SqlEntry[] {
  const conflict = retryFailed
    ? `DO UPDATE SET status = 'pending', attempts = 0, available_at = excluded.available_at, last_error = NULL
       WHERE topic_translation_jobs.status = 'failed'`
    : "DO NOTHING";
  return [
    {
      sql: `WITH targets(lang) AS (VALUES ('source'), ('zh'), ('en'), ('es'))
      INSERT INTO topic_translation_jobs (topic_id, target, status, available_at)
      SELECT t.id, targets.lang, 'pending', $translationAt
      FROM topics t CROSS JOIN targets
      LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = targets.lang
      WHERE t.id = $translationTopicId AND (
        (t.source_lang IS NULL AND targets.lang = 'source') OR
        (t.source_lang IS NOT NULL AND targets.lang != 'source' AND (
          (targets.lang != t.source_lang AND v.title IS NULL) OR
          (t.axes != '[]' AND targets.lang != COALESCE(t.axes_source_lang, t.source_lang) AND v.axes IS NULL)
        ))
      ) ${condition ? `AND (${condition.sql})` : ""}
      ON CONFLICT (topic_id, target) ${conflict}`,
      params: { ...condition?.params, translationTopicId: topicId, translationAt: Date.now() },
    },
  ];
}

export function enqueueTopicTranslations(topicId: string, condition?: SqlEntry): SqlEntry[] {
  return scheduleTopicTranslations(topicId, false, condition);
}

export function retryTopicTranslations(topicId: string, condition?: SqlEntry): SqlEntry[] {
  return scheduleTopicTranslations(topicId, true, condition);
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
