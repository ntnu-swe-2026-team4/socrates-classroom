CREATE TABLE violation_dispositions (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  target_user_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('mute', 'ban')),
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  created_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT,
  revoked_by TEXT,
  CHECK (target_user_id <> actor_id),
  CHECK (action <> 'mute' OR (expires_at IS NOT NULL AND expires_at > created_at)),
  CHECK (action <> 'ban' OR expires_at IS NULL),
  CHECK ((revoked_at IS NULL AND revoked_by IS NULL) OR
         (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revoked_at >= created_at))
);

CREATE UNIQUE INDEX violation_dispositions_active_ban
  ON violation_dispositions(classroom_id, target_user_id)
  WHERE action = 'ban' AND revoked_at IS NULL;
CREATE INDEX violation_dispositions_classroom_history
  ON violation_dispositions(classroom_id, created_at DESC, id DESC);
CREATE INDEX violation_dispositions_target_history
  ON violation_dispositions(classroom_id, target_user_id, created_at DESC, id DESC);
