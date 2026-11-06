CREATE TABLE IF NOT EXISTS course_announcements (
  id TEXT PRIMARY KEY,
  courseId TEXT NOT NULL,
  authorId TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  publishedAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_announcements_course ON course_announcements(courseId, publishedAt DESC);
