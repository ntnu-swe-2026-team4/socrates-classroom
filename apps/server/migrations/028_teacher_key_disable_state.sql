CREATE TRIGGER teacher_keys_disable_orphan_author_insert
BEFORE INSERT ON teacher_keys
WHEN NEW.disabled_by IS NOT NULL AND NEW.disabled_at IS NULL
BEGIN
  SELECT RAISE(ABORT, 'teacher_keys.disabled_by without disabled_at');
END;

CREATE TRIGGER teacher_keys_disable_orphan_author_update
BEFORE UPDATE ON teacher_keys
WHEN NEW.disabled_by IS NOT NULL AND NEW.disabled_at IS NULL
BEGIN
  SELECT RAISE(ABORT, 'teacher_keys.disabled_by without disabled_at');
END;

DROP TRIGGER IF EXISTS teacher_keys_disable_pairing_insert;
DROP TRIGGER IF EXISTS teacher_keys_disable_pairing_update;
