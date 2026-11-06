ALTER TABLE lesson_progress ADD COLUMN positionSeconds INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lesson_progress ADD COLUMN durationSeconds INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lesson_progress ADD COLUMN updatedAt TEXT;
