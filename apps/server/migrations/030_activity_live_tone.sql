ALTER TABLE activity_live_progress ADD COLUMN tone TEXT CHECK (tone IN ('engaged', 'neutral', 'confused', 'dismissive'));
