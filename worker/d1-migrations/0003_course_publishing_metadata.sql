ALTER TABLE courses ADD COLUMN categoryId TEXT;
ALTER TABLE courses ADD COLUMN instructorId TEXT;
ALTER TABLE courses ADD COLUMN discountPrice REAL;
ALTER TABLE courses ADD COLUMN durationHours REAL NOT NULL DEFAULT 0;
ALTER TABLE courses ADD COLUMN level TEXT NOT NULL DEFAULT 'beginner';
ALTER TABLE courses ADD COLUMN isFeatured INTEGER NOT NULL DEFAULT 0;
ALTER TABLE courses ADD COLUMN published INTEGER NOT NULL DEFAULT 1;
ALTER TABLE courses ADD COLUMN contentComingSoon INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_courses_published_created
  ON courses(published, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_courses_instructor
  ON courses(instructorId);
