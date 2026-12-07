CREATE TABLE teacher_key_usage_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  total_tokens INTEGER NOT NULL,
  cost_usd REAL,
  billed INTEGER NOT NULL DEFAULT 0,
  cache_read INTEGER,
  cache_write INTEGER,
  reasoning INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO teacher_key_usage_new (id, user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at)
  SELECT id, user_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at FROM teacher_key_usage;
DROP TABLE teacher_key_usage;
ALTER TABLE teacher_key_usage_new RENAME TO teacher_key_usage;
CREATE INDEX idx_teacher_key_usage_key_time ON teacher_key_usage(user_id, provider_id, created_at);
CREATE INDEX idx_teacher_key_usage_user_time ON teacher_key_usage(user_id, created_at);
CREATE INDEX idx_teacher_key_usage_created ON teacher_key_usage(created_at);

CREATE TABLE admin_key_usage_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_key_id TEXT NOT NULL REFERENCES admin_keys(id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  total_tokens INTEGER NOT NULL,
  cost_usd REAL,
  billed INTEGER NOT NULL DEFAULT 0,
  cache_read INTEGER,
  cache_write INTEGER,
  reasoning INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO admin_key_usage_new (id, admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at)
  SELECT id, admin_key_id, provider_id, model, input_tokens, output_tokens, total_tokens, cost_usd, billed, created_at FROM admin_key_usage;
DROP TABLE admin_key_usage;
ALTER TABLE admin_key_usage_new RENAME TO admin_key_usage;
CREATE INDEX idx_admin_key_usage_time ON admin_key_usage(admin_key_id, created_at);
CREATE INDEX idx_admin_key_usage_created ON admin_key_usage(created_at);
