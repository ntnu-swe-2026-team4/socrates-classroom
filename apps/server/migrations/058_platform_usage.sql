CREATE TABLE platform_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  traffic_class TEXT NOT NULL CHECK(traffic_class IN ('interactive', 'judgment', 'batch')),
  provider_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL CHECK(input_tokens >= 0),
  output_tokens INTEGER NOT NULL CHECK(output_tokens >= 0),
  total_tokens INTEGER NOT NULL CHECK(total_tokens > 0),
  cache_read INTEGER NOT NULL CHECK(cache_read >= 0),
  cache_write INTEGER NOT NULL CHECK(cache_write >= 0),
  reasoning INTEGER CHECK(reasoning >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_platform_usage_teacher_time ON platform_usage(teacher_id, created_at);
