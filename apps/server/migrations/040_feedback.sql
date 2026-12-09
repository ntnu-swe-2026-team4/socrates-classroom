CREATE TABLE feedback (
  id TEXT PRIMARY KEY,
  rating TEXT NOT NULL,
  message TEXT NOT NULL,
  email TEXT,
  route TEXT,
  mode TEXT NOT NULL,
  user_agent TEXT,
  user_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_feedback_created_at ON feedback (created_at DESC, id DESC);
