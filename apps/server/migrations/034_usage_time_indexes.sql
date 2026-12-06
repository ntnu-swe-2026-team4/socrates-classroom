CREATE INDEX idx_teacher_key_usage_user_time ON teacher_key_usage(user_id, created_at);
CREATE INDEX idx_teacher_key_usage_created ON teacher_key_usage(created_at);
CREATE INDEX idx_admin_key_usage_created ON admin_key_usage(created_at);
