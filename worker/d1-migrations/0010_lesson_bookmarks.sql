CREATE TABLE IF NOT EXISTS lesson_bookmarks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  lessonId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  UNIQUE(userId, lessonId)
);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON lesson_bookmarks(userId);
CREATE INDEX IF NOT EXISTS idx_bookmarks_lesson ON lesson_bookmarks(lessonId);
