ALTER TABLE chat_projection_checkpoints ADD COLUMN projector_version INTEGER NOT NULL DEFAULT 1 CHECK (projector_version >= 0);
