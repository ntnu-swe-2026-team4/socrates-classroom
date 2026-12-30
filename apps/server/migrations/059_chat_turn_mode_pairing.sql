CREATE TRIGGER chat_turn_events_mode_pairing_insert
BEFORE INSERT ON chat_turn_events
WHEN (NEW.kind = 'mode') != (NEW.mode IS NOT NULL)
BEGIN
  SELECT RAISE(ABORT, 'chat_turn_events.mode_kind_mismatch');
END;

CREATE TRIGGER chat_turn_events_mode_pairing_update
BEFORE UPDATE OF kind, mode ON chat_turn_events
WHEN (NEW.kind = 'mode') != (NEW.mode IS NOT NULL)
BEGIN
  SELECT RAISE(ABORT, 'chat_turn_events.mode_kind_mismatch');
END;
