CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  courseId TEXT NOT NULL,
  lessonId TEXT,
  title TEXT NOT NULL,
  passingScore INTEGER NOT NULL DEFAULT 70,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS quiz_questions (
  id TEXT PRIMARY KEY,
  quizId TEXT NOT NULL,
  question TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 1,
  orderIndex INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS quiz_options (
  id TEXT PRIMARY KEY,
  questionId TEXT NOT NULL,
  optionText TEXT NOT NULL,
  isCorrect INTEGER NOT NULL DEFAULT 0,
  orderIndex INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id TEXT PRIMARY KEY,
  quizId TEXT NOT NULL,
  userId TEXT NOT NULL,
  score INTEGER NOT NULL,
  passed INTEGER NOT NULL DEFAULT 0,
  startedAt TEXT NOT NULL,
  completedAt TEXT
);
CREATE TABLE IF NOT EXISTS quiz_answers (
  id TEXT PRIMARY KEY,
  attemptId TEXT NOT NULL,
  questionId TEXT NOT NULL,
  optionId TEXT,
  isCorrect INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_quizzes_course ON quizzes(courseId);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON quiz_attempts(userId, quizId);
