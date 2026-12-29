ALTER TABLE users ADD COLUMN is_anonymous INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN anonymous_expires_at INTEGER;
CREATE INDEX users_anonymous_expires ON users(anonymous_expires_at) WHERE is_anonymous = 1;
