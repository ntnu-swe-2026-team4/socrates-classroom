CREATE TABLE solo_reports (
  thread_id    TEXT PRIMARY KEY REFERENCES solo_threads(id) ON DELETE CASCADE,
  status       TEXT NOT NULL CHECK (status IN ('pending', 'generating', 'ready', 'failed')),
  run_episode  INTEGER NOT NULL DEFAULT 1,
  content      TEXT,
  failure_code TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
