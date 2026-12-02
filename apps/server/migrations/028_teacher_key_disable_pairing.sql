-- disabled_by / disabled_at are one managed-disable state and must never be
-- written apart: half-written rows would make the admin console misread a key
-- as enabled (or as disabled with no owner). Enforce the pairing at the DB
-- boundary so every writer — including ON DELETE SET NULL, whose implicit
-- write fires BEFORE UPDATE triggers — fails loudly instead of corrupting a
-- row. Legitimate writes always set or clear both columns in one statement.
CREATE TRIGGER teacher_keys_disable_pairing_insert
BEFORE INSERT ON teacher_keys
WHEN (NEW.disabled_by IS NULL) != (NEW.disabled_at IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'teacher_keys.disabled_by/disabled_at pairing violated');
END;

CREATE TRIGGER teacher_keys_disable_pairing_update
BEFORE UPDATE ON teacher_keys
WHEN (NEW.disabled_by IS NULL) != (NEW.disabled_at IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'teacher_keys.disabled_by/disabled_at pairing violated');
END;
