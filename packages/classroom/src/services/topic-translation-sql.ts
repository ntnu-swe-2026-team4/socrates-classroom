import type { SqlEntry } from "@socrates/lib";

export function enqueueTopicTranslations(topicId: string): SqlEntry[] {
  return [
    {
      sql: `WITH targets(lang) AS (VALUES ('source'), ('zh'), ('en'), ('es'))
      INSERT INTO topic_translation_jobs (topic_id, target, status, available_at)
      SELECT t.id, targets.lang, 'pending', $at
      FROM topics t CROSS JOIN targets
      LEFT JOIN topic_translations v ON v.topic_id = t.id AND v.lang = targets.lang
      WHERE t.id = $topicId AND (
        (t.source_lang IS NULL AND targets.lang = 'source') OR
        (t.source_lang IS NOT NULL AND targets.lang != 'source' AND (
          (targets.lang != t.source_lang AND v.title IS NULL) OR
          (t.axes != '[]' AND targets.lang != COALESCE(t.axes_source_lang, t.source_lang) AND v.axes IS NULL)
        ))
      )
      ON CONFLICT (topic_id, target) DO NOTHING`,
      params: { topicId, at: Date.now() },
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
