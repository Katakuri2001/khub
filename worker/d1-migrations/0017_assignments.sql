CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  courseId TEXT NOT NULL,
  lessonId TEXT,
  title TEXT NOT NULL,
  instructions TEXT,
  dueDate TEXT,
  points INTEGER NOT NULL DEFAULT 100,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(courseId);

CREATE TABLE IF NOT EXISTS assignment_submissions (
  id TEXT PRIMARY KEY,
  assignmentId TEXT NOT NULL,
  userId TEXT NOT NULL,
  userEmail TEXT NOT NULL,
  content TEXT,
  fileKey TEXT,
  fileUrl TEXT,
  grade INTEGER,
  feedback TEXT,
  submittedAt TEXT NOT NULL,
  gradedAt TEXT,
  gradedBy TEXT,
  UNIQUE(assignmentId, userId)
);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON assignment_submissions(assignmentId);
CREATE INDEX IF NOT EXISTS idx_submissions_user ON assignment_submissions(userId);
