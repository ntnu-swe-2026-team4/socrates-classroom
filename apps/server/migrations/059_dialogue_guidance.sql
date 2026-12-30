ALTER TABLE activity_participants ADD COLUMN dialogue_guidance TEXT
  CHECK (dialogue_guidance IN ('absolutist', 'multiplist', 'evaluativist'));
