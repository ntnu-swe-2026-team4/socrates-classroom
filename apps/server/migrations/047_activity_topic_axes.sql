ALTER TABLE activities ADD COLUMN topic_axes TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(topic_axes));

UPDATE activities
SET topic_axes = COALESCE((SELECT topics.axes FROM topics WHERE topics.id = activities.topic_id), '[]');
