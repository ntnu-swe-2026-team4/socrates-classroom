CREATE TABLE classroom_mutes (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL CHECK (expires_at > created_at),
  revoked_at TEXT,
  revoked_by TEXT,
  CHECK ((revoked_at IS NULL AND revoked_by IS NULL) OR
         (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revoked_at >= created_at AND revoked_at < expires_at))
);

CREATE INDEX classroom_mutes_active ON classroom_mutes(classroom_id, user_id, expires_at)
  WHERE revoked_at IS NULL;
CREATE INDEX classroom_mutes_history ON classroom_mutes(classroom_id, created_at DESC, id DESC);
