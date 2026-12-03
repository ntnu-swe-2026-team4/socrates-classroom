CREATE TABLE chat_turn_events (
  activity_id    TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  entry_id       INTEGER NOT NULL CHECK (entry_id >= 1),
  event_version  INTEGER NOT NULL CHECK (event_version = 1),
  kind           TEXT NOT NULL CHECK (kind IN ('message', 'emotion', 'violation')),
  turn           INTEGER NOT NULL CHECK (turn >= 0),
  role           TEXT CHECK (role IS NULL OR role IN ('user', 'assistant')),
  text           TEXT,
  emotion        TEXT CHECK (emotion IS NULL OR emotion IN ('happy', 'angry', 'confused', 'neutral')),
  confidence     REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  violation_type TEXT CHECK (violation_type IS NULL OR violation_type IN ('on_topic', 'math', 'coding', 'injection', 'other')),
  excerpt        TEXT,
  occurred_at    INTEGER NOT NULL,
  PRIMARY KEY (activity_id, participant_id, entry_id),
  FOREIGN KEY (activity_id, participant_id) REFERENCES activity_participants(activity_id, id) ON DELETE CASCADE
);

CREATE TABLE chat_projection_checkpoints (
  activity_id    TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  last_entry_id  INTEGER NOT NULL CHECK (last_entry_id >= 0),
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (activity_id, participant_id),
  FOREIGN KEY (activity_id, participant_id) REFERENCES activity_participants(activity_id, id) ON DELETE CASCADE
);

-- live_projection_legacy flips meaning: it now marks "predates the D1 read
-- model", so a missing checkpoint on such an activity displays as unknown and
-- is backfilled by draining the DO entry log, while post-migration activities
-- can trust the "no checkpoint yet" default of an empty conversation.
UPDATE activities SET live_projection_legacy = 1;

-- Retired with the LiveProgressProjection alarm: the read model table is the
-- only projection now. Pre-existing progress rows are superseded by draining
-- the DO entry logs (checkpoint-guarded backfill).
DROP TABLE activity_live_progress;
