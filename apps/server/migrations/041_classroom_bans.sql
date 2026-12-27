CREATE TABLE classroom_bans (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  revoked_by TEXT,
  CHECK (user_id <> created_by),
  CHECK ((revoked_at IS NULL AND revoked_by IS NULL) OR
         (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revoked_at >= created_at))
);

CREATE UNIQUE INDEX classroom_bans_active ON classroom_bans(classroom_id, user_id) WHERE revoked_at IS NULL;
CREATE INDEX classroom_bans_history ON classroom_bans(classroom_id, created_at DESC, id DESC);
CREATE INDEX classroom_bans_account_history ON classroom_bans(classroom_id, user_id, created_at DESC, id DESC);
CREATE INDEX classroom_mutes_account_history ON classroom_mutes(classroom_id, user_id, created_at DESC, id DESC);
