ALTER TABLE classrooms ADD COLUMN join_code_enabled INTEGER NOT NULL DEFAULT 1 CHECK (join_code_enabled IN (0, 1));
ALTER TABLE activities ADD COLUMN join_code TEXT NULL;
CREATE UNIQUE INDEX activities_join_code ON activities(join_code) WHERE join_code IS NOT NULL;
