ALTER TABLE classrooms ADD COLUMN join_code_enabled INTEGER NOT NULL DEFAULT 1 CHECK (join_code_enabled IN (0, 1));
