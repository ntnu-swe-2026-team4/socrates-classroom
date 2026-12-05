INSERT INTO topics (
  id, owner_id, classroom_id, title, statement, prompts, axes, source_lang, axes_source_lang, created_at
) VALUES
  (
    't_fx_trolley', NULL, NULL,
    '電車難題：你會拉桿嗎？',
    '一輛失控電車即將撞上五個人；你可以拉桿讓它轉向另一條軌道，但會撞死一個人。你拉嗎？',
    '["你的直覺是拉還是不拉？為什麼？","如果那一個人是你的家人呢？","如果那五個人是罪犯呢？"]',
    '[{"name":"拉桿的理由","left":"看結果：救多數","right":"看手段：不能親手害人"}]',
    'zh', 'zh', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  ),
  (
    't_fx_surrogate', NULL, NULL,
    '代理孕母的承諾',
    '孕母在契約中同意放棄孩子，生產後卻想留下他。契約應該被遵守嗎？',
    '["契約成立的前提是什麼？","身體可以成為契約標的嗎？","孩子的利益算誰的？"]',
    '[{"name":"契約與人情","left":"契約應該被遵守","right":"人情與孩子優先"}]',
    'zh', 'zh', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  ),
  (
    't_fx_ai_rights', NULL, NULL,
    'AI 應該有權利嗎？',
    '如果 AI 表現出與人無異的痛苦，我們有義務顧慮它嗎？',
    '["權利來自什麼？","表現出痛苦等於擁有痛苦嗎？","你的判斷依賴後果還是原則？"]',
    '[{"name":"權利的來源","left":"看表現：會痛就該顧慮","right":"看本質：表現不等於擁有"}]',
    'zh', 'zh', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  )
ON CONFLICT(id) DO UPDATE SET
  source_lang = COALESCE(topics.source_lang, excluded.source_lang),
  axes_source_lang = COALESCE(topics.axes_source_lang, excluded.axes_source_lang)
WHERE topics.classroom_id IS NULL AND topics.owner_id IS NULL
  AND (topics.source_lang IS NULL OR topics.axes_source_lang IS NULL);

WITH translations(topic_id, lang, title, statement, prompts, axes) AS (
  VALUES
    (
      't_fx_trolley', 'en',
      'The Trolley Problem: Would You Pull the Lever?',
      'A runaway trolley is about to hit five people. You can pull a lever to divert it onto another track, but it will kill one person there. Would you pull the lever?',
      '["What is your instinct: pull the lever or leave it alone? Why?","What if the one person were a member of your family?","What if the five people were convicted criminals?"]',
      '[{"name":"Reason for pulling the lever","left":"Outcome: save more people","right":"Act: do not harm someone directly"}]'
    ),
    (
      't_fx_trolley', 'es',
      'El dilema del tranvía: ¿tirarías de la palanca?',
      'Un tranvía fuera de control está a punto de arrollar a cinco personas. Puedes tirar de una palanca para desviarlo a otra vía, pero allí matará a una persona. ¿Tirarías de la palanca?',
      '["¿Qué te dice tu instinto: tirar de la palanca o dejarla como está? ¿Por qué?","¿Y si esa persona fuera de tu familia?","¿Y si las cinco personas hubieran sido condenadas por un delito?"]',
      '[{"name":"Motivo para tirar de la palanca","left":"Resultado: salvar a más personas","right":"Acción: no causar daño directo"}]'
    ),
    (
      't_fx_surrogate', 'en',
      'The Surrogate''s Promise',
      'A surrogate agrees in a contract to give up the child, but after giving birth, she wants to keep the child. Should the contract be honored?',
      '["What conditions make a contract valid?","Can someone''s body be the subject of a contract?","Who gets to decide what is best for the child?"]',
      '[{"name":"Contract versus personal concerns","left":"The contract should be honored","right":"Put people and the child first"}]'
    ),
    (
      't_fx_surrogate', 'es',
      'El compromiso de la gestante subrogada',
      'Una gestante subrogada se compromete por contrato a entregar al bebé, pero después de dar a luz quiere quedarse con él. ¿Se debe respetar el contrato?',
      '["¿Qué condiciones hacen válido un contrato?","¿Puede el cuerpo de una persona ser objeto de un contrato?","¿Quién decide qué es lo mejor para el niño?"]',
      '[{"name":"Contrato y circunstancias personales","left":"Se debe respetar el contrato","right":"Las personas y el niño primero"}]'
    ),
    (
      't_fx_ai_rights', 'en',
      'Should AI Have Rights?',
      'If an AI shows signs of suffering indistinguishable from a human''s, do we have a duty to take its suffering into account?',
      '["Where do rights come from?","Does showing signs of suffering mean actually suffering?","Does your judgment depend on consequences or principles?"]',
      '[{"name":"The basis for rights","left":"Behavior: take signs of pain seriously","right":"Experience: showing is not feeling"}]'
    ),
    (
      't_fx_ai_rights', 'es',
      '¿Debería la IA tener derechos?',
      'Si una IA muestra señales de sufrimiento indistinguibles de las de una persona, ¿tenemos el deber de tener en cuenta su sufrimiento?',
      '["¿De dónde vienen los derechos?","¿Mostrar señales de sufrimiento equivale a sufrir?","¿Tu juicio se basa en las consecuencias o en los principios?"]',
      '[{"name":"El fundamento de los derechos","left":"Conducta: atender las señales de dolor","right":"Experiencia: mostrar no es sentir"}]'
    )
)
INSERT INTO topic_translations (topic_id, lang, title, statement, prompts, axes)
SELECT t.topic_id, t.lang, t.title, t.statement, t.prompts, t.axes
FROM translations t JOIN topics ON topics.id = t.topic_id
WHERE topics.classroom_id IS NULL AND topics.owner_id IS NULL AND topics.source_lang = 'zh'
ON CONFLICT(topic_id, lang) DO UPDATE SET
  title = COALESCE(topic_translations.title, excluded.title),
  statement = COALESCE(topic_translations.statement, excluded.statement),
  prompts = COALESCE(topic_translations.prompts, excluded.prompts),
  axes = COALESCE(topic_translations.axes, excluded.axes)
WHERE topic_translations.title IS NULL OR topic_translations.axes IS NULL;

UPDATE topics AS copy
SET source_lang = COALESCE(copy.source_lang, source.source_lang),
    axes_source_lang = COALESCE(copy.axes_source_lang, source.axes_source_lang)
FROM topics AS source
WHERE source.id IN ('t_fx_trolley', 't_fx_surrogate', 't_fx_ai_rights')
  AND source.owner_id IS NULL AND source.classroom_id IS NULL
  AND source.source_lang = 'zh' AND source.axes_source_lang = 'zh'
  AND copy.copied_from = source.id AND copy.classroom_id IS NOT NULL AND copy.deleted_at IS NULL
  AND (copy.title, copy.statement, copy.summary, copy.prompts, copy.axes)
    IS (source.title, source.statement, source.summary, source.prompts, source.axes)
  AND (copy.source_lang IS NULL OR copy.axes_source_lang IS NULL);

INSERT INTO topic_translations (topic_id, lang, title, statement, summary, prompts, axes)
SELECT copy.id, t.lang, t.title, t.statement, t.summary, t.prompts, t.axes
FROM topics AS source
JOIN topics AS copy ON copy.copied_from = source.id
JOIN topic_translations AS t ON t.topic_id = source.id
WHERE source.id IN ('t_fx_trolley', 't_fx_surrogate', 't_fx_ai_rights')
  AND source.owner_id IS NULL AND source.classroom_id IS NULL
  AND source.source_lang = 'zh' AND source.axes_source_lang = 'zh'
  AND copy.classroom_id IS NOT NULL AND copy.deleted_at IS NULL
  AND copy.source_lang = 'zh' AND copy.axes_source_lang = 'zh' AND t.lang IN ('en', 'es')
  AND (copy.title, copy.statement, copy.summary, copy.prompts, copy.axes)
    IS (source.title, source.statement, source.summary, source.prompts, source.axes)
ON CONFLICT(topic_id, lang) DO UPDATE SET
  title = COALESCE(topic_translations.title, excluded.title),
  statement = COALESCE(topic_translations.statement, excluded.statement),
  summary = COALESCE(topic_translations.summary, excluded.summary),
  prompts = COALESCE(topic_translations.prompts, excluded.prompts),
  axes = COALESCE(topic_translations.axes, excluded.axes)
WHERE topic_translations.title IS NULL OR topic_translations.axes IS NULL;
