ALTER TABLE teacher_keys ADD COLUMN quota_window TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE admin_keys ADD COLUMN quota_window TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE teacher_key_models ADD COLUMN rpm_limit INTEGER;
ALTER TABLE teacher_key_models ADD COLUMN spend_cap_monthly REAL;
ALTER TABLE admin_key_models ADD COLUMN rpm_limit INTEGER;
ALTER TABLE admin_key_models ADD COLUMN spend_cap_monthly REAL;
