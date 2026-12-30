CREATE TABLE chat_turn_events_next (
  activity_id    TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  entry_id       INTEGER NOT NULL CHECK (entry_id >= 1),
  event_version  INTEGER NOT NULL CHECK (event_version = 1),
  kind           TEXT NOT NULL CHECK (kind IN ('message', 'emotion', 'violation', 'conclusion_proposed', 'concluded', 'mode')),
  turn           INTEGER NOT NULL CHECK (turn >= 0),
  role           TEXT CHECK (role IS NULL OR role IN ('user', 'assistant')),
  text           TEXT,
  emotion        TEXT CHECK (emotion IS NULL OR emotion IN ('happy', 'angry', 'confused', 'neutral')),
  confidence     REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  violation_type TEXT CHECK (violation_type IS NULL OR violation_type IN ('on_topic', 'off_topic', 'injection', 'profanity', 'harassment_hate', 'unsafe_content', 'self_harm', 'math', 'coding', 'other')),
  excerpt        TEXT,
  mode           TEXT CHECK (mode IS NULL OR mode IN ('probing', 'challenging', 'confirming', 'thinking', 'summarizing', 'lookup')),
  occurred_at    INTEGER NOT NULL,
  PRIMARY KEY (activity_id, participant_id, entry_id),
  FOREIGN KEY (activity_id, participant_id) REFERENCES activity_participants(activity_id, id) ON DELETE CASCADE
);

INSERT INTO chat_turn_events_next (activity_id, participant_id, entry_id, event_version, kind, turn, role, text, emotion, confidence, violation_type, excerpt, mode, occurred_at)
SELECT activity_id, participant_id, entry_id, event_version, kind, turn, role, text, emotion, confidence, violation_type, excerpt, mode, occurred_at FROM chat_turn_events;

DROP TABLE chat_turn_events;

ALTER TABLE chat_turn_events_next RENAME TO chat_turn_events;
