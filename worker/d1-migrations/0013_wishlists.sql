CREATE TABLE IF NOT EXISTS wishlists (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  UNIQUE(userId, courseId)
);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists(userId);
CREATE INDEX IF NOT EXISTS idx_wishlists_course ON wishlists(courseId);
