ALTER TABLE classrooms ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0;

UPDATE classrooms SET is_default = 1 WHERE id IN ('c_fx_philosophy', 'c_fx_ethics');
