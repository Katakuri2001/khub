CREATE TABLE IF NOT EXISTS lesson_notes (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  lessonId TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updatedAt TEXT NOT NULL,
  UNIQUE(userId, lessonId)
);
CREATE INDEX IF NOT EXISTS idx_notes_user ON lesson_notes(userId);
CREATE INDEX IF NOT EXISTS idx_notes_lesson ON lesson_notes(lessonId);
