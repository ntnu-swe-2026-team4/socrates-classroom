CREATE TABLE background_tasks (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  classroom_id TEXT REFERENCES classrooms(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL CHECK (kind IN ('topic_generation')),
  status       TEXT NOT NULL CHECK (status IN ('pending', 'running', 'ready', 'failed')),
  progress     INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  title        TEXT NOT NULL,
  lang         TEXT NOT NULL CHECK (lang IN ('zh', 'en', 'es')),
  payload      TEXT NOT NULL CHECK (json_valid(payload)),
  result       TEXT CHECK (result IS NULL OR json_valid(result)),
  error_code   TEXT CHECK (error_code IS NULL OR error_code IN ('generation_failed', 'llm_unavailable')),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  CHECK ((status = 'ready') = (result IS NOT NULL)),
  CHECK ((status = 'failed') = (error_code IS NOT NULL))
);

CREATE INDEX background_tasks_user ON background_tasks(user_id, updated_at DESC, id DESC);
