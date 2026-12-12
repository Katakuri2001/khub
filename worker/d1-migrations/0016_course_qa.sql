CREATE TABLE IF NOT EXISTS course_questions (
  id TEXT PRIMARY KEY,
  courseId TEXT NOT NULL,
  lessonId TEXT,
  userId TEXT NOT NULL,
  userEmail TEXT NOT NULL,
  username TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS course_answers (
  id TEXT PRIMARY KEY,
  questionId TEXT NOT NULL,
  userId TEXT NOT NULL,
  userEmail TEXT NOT NULL,
  content TEXT NOT NULL,
  isAccepted INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_questions_course ON course_questions(courseId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_answers_question ON course_answers(questionId, createdAt ASC);
