ALTER TABLE activities ADD COLUMN idle_threshold_minutes INTEGER NOT NULL DEFAULT 5 CHECK (idle_threshold_minutes BETWEEN 1 AND 120);
