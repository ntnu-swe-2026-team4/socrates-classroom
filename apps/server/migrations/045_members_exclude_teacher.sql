DELETE FROM members
WHERE user_id = (SELECT teacher_id FROM classrooms WHERE id = classroom_id);

DELETE FROM activity_participants
WHERE kind IN ('member', 'guest') AND user_id IS NOT NULL
  AND user_id = (
    SELECT c.teacher_id FROM activities a JOIN classrooms c ON c.id = a.classroom_id
    WHERE a.id = activity_participants.activity_id
  )
  AND EXISTS (
    SELECT 1 FROM activities a WHERE a.id = activity_participants.activity_id AND a.finished_at IS NULL
  );

CREATE TRIGGER members_no_teacher_insert
BEFORE INSERT ON members
WHEN NEW.user_id = (SELECT teacher_id FROM classrooms WHERE id = NEW.classroom_id)
BEGIN
  SELECT RAISE(ABORT, 'members.classroom_teacher_not_allowed');
END;

CREATE TRIGGER members_no_teacher_update
BEFORE UPDATE OF classroom_id, user_id ON members
WHEN NEW.user_id = (SELECT teacher_id FROM classrooms WHERE id = NEW.classroom_id)
  AND (NEW.classroom_id IS NOT OLD.classroom_id OR NEW.user_id IS NOT OLD.user_id)
BEGIN
  SELECT RAISE(ABORT, 'members.classroom_teacher_not_allowed');
END;
