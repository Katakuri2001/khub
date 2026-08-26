CREATE TABLE IF NOT EXISTS reviews_canon (
  id TEXT PRIMARY KEY,
  courseId TEXT,
  userId TEXT,
  userEmail TEXT,
  username TEXT,
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
INSERT INTO reviews_canon (id, courseId, userId, userEmail, username, rating, comment, deletedAt, createdAt, updatedAt)
  SELECT CAST(r.id AS TEXT), CAST(r.course_id AS TEXT), CAST(r.user_id AS TEXT), COALESCE(u.email, ''), COALESCE(u.username, ''), r.rating, r.comment, NULL, r.created_at, r.updated_at FROM reviews r;
DROP TABLE reviews;
ALTER TABLE reviews_canon RENAME TO reviews;

CREATE TABLE IF NOT EXISTS lessons_canon (
  id TEXT PRIMARY KEY,
  courseId TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  isFree INTEGER NOT NULL DEFAULT 0,
  videoUrl TEXT,
  pdfKey TEXT,
  pdfUrl TEXT,
  pdfSize INTEGER NOT NULL DEFAULT 0,
  orderIndex INTEGER NOT NULL DEFAULT 0,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT
);
INSERT INTO lessons_canon (id, courseId, title, description, isFree, videoUrl, pdfKey, pdfUrl, pdfSize, orderIndex, deletedAt, createdAt)
  SELECT CAST(l.id AS TEXT), CAST(l.course_id AS TEXT), l.title, l.description, l.is_free, l.video_url, l.pdf_key, l.pdf_url, l.pdf_size, l.order_index, NULL, l.created_at FROM lessons l;
DROP TABLE lessons;
ALTER TABLE lessons_canon RENAME TO lessons;

ALTER TABLE users ADD COLUMN deletedAt TEXT;
ALTER TABLE courses ADD COLUMN deletedAt TEXT;
ALTER TABLE teachers ADD COLUMN deletedAt TEXT;
ALTER TABLE news ADD COLUMN deletedAt TEXT;
ALTER TABLE notifications ADD COLUMN toEmail TEXT;
ALTER TABLE notifications ADD COLUMN toRole TEXT;

CREATE TABLE IF NOT EXISTS lesson_progress (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  lessonId TEXT NOT NULL,
  completedAt TEXT NOT NULL,
  UNIQUE(userId, lessonId)
);
