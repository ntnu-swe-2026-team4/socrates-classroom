import { newId, nowIso, type SqlEntry } from "@socrates/lib";
import { enqueueTopicTranslations, inheritTopicTranslations } from "./topic-translation-sql";

export function snapshotReferencedSystemTopic(id: string, condition: SqlEntry): SqlEntry[] {
  const snapshot = newId("t_");
  const params = { ...condition.params, systemTopicId: id, snapshot, archivedAt: nowIso() };
  return [
    {
      sql: `INSERT INTO topics (id, owner_id, classroom_id, copied_from, title, statement, summary, prompts, axes,
                              source_lang, axes_source_lang, created_at, deleted_at)
            SELECT $snapshot, NULL, NULL, id, title, statement, summary, prompts, axes,
                   source_lang, axes_source_lang, created_at, $archivedAt
            FROM topics WHERE id = $systemTopicId AND ${condition.sql}
              AND EXISTS (SELECT 1 FROM activities WHERE topic_id = $systemTopicId)`,
      params,
    },
    inheritTopicTranslations(snapshot, id, true),
    ...enqueueTopicTranslations(snapshot),
    {
      sql: `UPDATE activities SET topic_id = $snapshot WHERE topic_id = $systemTopicId
              AND EXISTS (SELECT 1 FROM topics WHERE id = $snapshot)`,
      params,
    },
  ];
}
