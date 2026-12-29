ALTER TABLE users ADD COLUMN pending_password_hash TEXT NULL;

DROP INDEX users_pending_email;
