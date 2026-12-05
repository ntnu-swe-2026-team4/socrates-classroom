-- #638: add the asynchronous report lifecycle — a run flips pending ->
-- generating (with the ISO timestamp the status API exposes as startedAt)
-- while it is in flight. Recreate the table to widen the status CHECK; D1
-- cannot ALTER a CHECK constraint.
CREATE TABLE reports_new (
  activity_id     TEXT PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
  status          TEXT NOT NULL CHECK (status IN ('pending', 'generating', 'partial', 'ready', 'failed')),
  run_episode     INTEGER NOT NULL DEFAULT 0,
  started_at      TEXT,
  teacher_report  TEXT,
  student_reports TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

INSERT INTO reports_new (activity_id, status, run_episode, started_at, teacher_report, student_reports, created_at, updated_at)
  SELECT activity_id, status, run_episode, NULL, teacher_report, student_reports, created_at, updated_at FROM reports;

DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;
