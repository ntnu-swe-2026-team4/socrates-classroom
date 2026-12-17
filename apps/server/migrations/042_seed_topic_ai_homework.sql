INSERT INTO topics (
  id, owner_id, classroom_id, title, statement, prompts, axes, source_lang, axes_source_lang, created_at
) VALUES
  (
    't_fx_ai_homework', NULL, NULL,
    '作業與考試的 AI 使用',
    '當今業界已逐漸整合 AI 共同協作。是否應該允許學生運用 AI 工具來完成作業與考試？',
    '["作業與考試想衡量的，到底是什麼？","運用 AI 完成的成果，還能代表學生自己的能力嗎？","如果業界都靠 AI 協作，學校限制使用的理由是什麼？"]',
    '[{"name":"學習與工具","left":"善用 AI：為業界做準備","right":"如實學習：成果要代表自己"}]',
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
      't_fx_ai_homework', 'en',
      'AI Use in Homework and Exams',
      'Industry is steadily integrating AI collaboration. Should schools allow students to use AI tools to complete homework and exams?',
      '["What are homework and exams really meant to measure?","Can work completed with AI still count as the student''s own ability?","If the industry already relies on AI collaboration, what justifies restricting it at school?"]',
      '[{"name":"Learning versus tools","left":"Embrace AI: train for the industry","right":"Authentic learning: the work is yours"}]'
    ),
    (
      't_fx_ai_homework', 'es',
      'El uso de la IA en tareas y exámenes',
      'La industria integra cada vez más la colaboración con IA. ¿Deberían las escuelas permitir que el alumnado use herramientas de IA para hacer las tareas y los exámenes?',
      '["¿Qué deberían medir realmente las tareas y los exámenes?","¿Un trabajo hecho con IA sigue siendo capacidad propia?","Si la industria ya colabora con la IA, ¿qué sentido tiene prohibirla en la escuela?"]',
      '[{"name":"Aprendizaje frente a herramientas","left":"Adoptar la IA: formar para la industria","right":"Aprendizaje real: el trabajo es tuyo"}]'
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
