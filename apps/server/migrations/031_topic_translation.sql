ALTER TABLE topics ADD COLUMN source_lang TEXT CHECK (source_lang IN ('zh', 'en', 'es'));
ALTER TABLE topics ADD COLUMN axes_source_lang TEXT CHECK (axes_source_lang IN ('zh', 'en', 'es'));

CREATE TABLE topic_translations (
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  lang TEXT NOT NULL CHECK (lang IN ('zh', 'en', 'es')),
  title TEXT,
  statement TEXT,
  summary TEXT,
  prompts TEXT,
  axes TEXT,
  PRIMARY KEY (topic_id, lang),
  CHECK (
    (title IS NOT NULL AND statement IS NOT NULL AND prompts IS NOT NULL) OR
    (title IS NULL AND statement IS NULL AND prompts IS NULL AND summary IS NULL AND axes IS NOT NULL)
  )
);

CREATE TABLE topic_translation_jobs (
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  target TEXT NOT NULL CHECK (target IN ('source', 'zh', 'en', 'es')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'ready', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at INTEGER,
  lease_token TEXT,
  lease_until INTEGER,
  last_error TEXT,
  PRIMARY KEY (topic_id, target),
  CHECK (status != 'pending' OR available_at IS NOT NULL),
  CHECK (
    (status = 'running' AND lease_token IS NOT NULL AND lease_until IS NOT NULL) OR
    (status != 'running' AND lease_token IS NULL AND lease_until IS NULL)
  )
);

CREATE INDEX topic_translation_jobs_pending ON topic_translation_jobs(available_at) WHERE status = 'pending';
CREATE INDEX topic_translation_jobs_running ON topic_translation_jobs(lease_until) WHERE status = 'running';
