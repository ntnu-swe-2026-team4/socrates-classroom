ALTER TABLE users ADD COLUMN lang_new TEXT NOT NULL DEFAULT 'zh';
UPDATE users SET lang_new = lang;
ALTER TABLE users DROP COLUMN lang;
ALTER TABLE users RENAME COLUMN lang_new TO lang;

ALTER TABLE topics ADD COLUMN source_lang_new TEXT;
UPDATE topics SET source_lang_new = source_lang;
ALTER TABLE topics DROP COLUMN source_lang;
ALTER TABLE topics RENAME COLUMN source_lang_new TO source_lang;

ALTER TABLE topics ADD COLUMN axes_source_lang_new TEXT;
UPDATE topics SET axes_source_lang_new = axes_source_lang;
ALTER TABLE topics DROP COLUMN axes_source_lang;
ALTER TABLE topics RENAME COLUMN axes_source_lang_new TO axes_source_lang;

CREATE TABLE topic_translations_new (
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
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
INSERT INTO topic_translations_new (topic_id, lang, title, statement, summary, prompts, axes)
  SELECT topic_id, lang, title, statement, summary, prompts, axes FROM topic_translations;
DROP TABLE topic_translations;
ALTER TABLE topic_translations_new RENAME TO topic_translations;

CREATE TABLE topic_translation_jobs_new (
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  target TEXT NOT NULL,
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
INSERT INTO topic_translation_jobs_new (topic_id, target, status, attempts, available_at, lease_token, lease_until, last_error)
  SELECT topic_id, target, status, attempts, available_at, lease_token, lease_until, last_error FROM topic_translation_jobs;
DROP TABLE topic_translation_jobs;
ALTER TABLE topic_translation_jobs_new RENAME TO topic_translation_jobs;

CREATE INDEX topic_translation_jobs_pending ON topic_translation_jobs(available_at) WHERE status = 'pending';
CREATE INDEX topic_translation_jobs_running ON topic_translation_jobs(lease_until) WHERE status = 'running';
