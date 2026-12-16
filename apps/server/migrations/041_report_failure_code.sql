ALTER TABLE reports ADD COLUMN failure_code TEXT CHECK (failure_code IN ('generation_failed', 'generation_timeout'));
