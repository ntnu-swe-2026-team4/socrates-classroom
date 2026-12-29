ALTER TABLE activities ADD COLUMN idle_timeout_minutes INTEGER NOT NULL DEFAULT 5 CHECK (idle_timeout_minutes >= 1 AND idle_timeout_minutes <= 120);
