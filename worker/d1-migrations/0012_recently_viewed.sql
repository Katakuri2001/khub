CREATE TABLE IF NOT EXISTS recently_viewed (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  viewedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_user ON recently_viewed(userId, viewedAt DESC);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_course ON recently_viewed(courseId);
