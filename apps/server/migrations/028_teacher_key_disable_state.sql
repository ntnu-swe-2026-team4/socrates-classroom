-- The managed-disable state of a teacher key lives in disabled_at alone;
-- disabled_by is author metadata and may be cleared independently by the
-- ON DELETE SET NULL foreign key when the author account is deleted (the key
-- must stay disabled, and the gateway enables a key on disabled_at IS NULL).
-- The only illegal shape is an author without a disable timestamp, so only
-- that shape aborts at the DB boundary; legitimate writes always set or clear
-- both columns in one statement.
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

-- An earlier form of this migration aborted every unpaired write, including
-- the FK ON DELETE SET NULL implicit write, which made any user who had ever
-- disabled a key undeletable; drop it where it was applied.
DROP TRIGGER IF EXISTS teacher_keys_disable_pairing_insert;
DROP TRIGGER IF EXISTS teacher_keys_disable_pairing_update;
