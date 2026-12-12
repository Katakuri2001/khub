CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  name TEXT,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  status TEXT NOT NULL DEFAULT 'active',
  emailVerifiedAt TEXT,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS refresh_sessions (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  tokenHash TEXT NOT NULL UNIQUE,
  createdAt TEXT NOT NULL,
  expiresAt TEXT NOT NULL,
  revokedAt TEXT,
  lastUsedAt TEXT,
  userAgent TEXT,
  ipAddress TEXT
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  tokenHash TEXT NOT NULL UNIQUE,
  expiresAt TEXT NOT NULL,
  usedAt TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  tokenHash TEXT NOT NULL UNIQUE,
  expiresAt TEXT NOT NULL,
  usedAt TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL DEFAULT 0,
  author TEXT,
  parts INTEGER NOT NULL DEFAULT 1,
  cover TEXT,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  lastContentUploaded TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  type TEXT,
  fromEmail TEXT,
  toEmail TEXT,
  toRole TEXT,
  message TEXT,
  handled INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  permitted INTEGER NOT NULL DEFAULT 1,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  courseId TEXT,
  userEmail TEXT,
  paymentPlan TEXT,
  payments TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  expiresAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL UNIQUE,
  originalName TEXT,
  url TEXT,
  contentType TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lessons (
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
  schedulePublishAt TEXT,
  isPublished INTEGER NOT NULL DEFAULT 1,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bundles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  courseIds TEXT,
  discountPercent INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT,
  authorName TEXT,
  visible INTEGER NOT NULL DEFAULT 1,
  deletedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS blog (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT,
  authorName TEXT,
  tags TEXT,
  cover TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  courseId TEXT,
  userId TEXT,
  userEmail TEXT,
  username TEXT,
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT,
  deletedAt TEXT,
  verifiedPurchase INTEGER NOT NULL DEFAULT 0,
  teacherResponse TEXT,
  respondedAt TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  lessonId TEXT NOT NULL,
  completedAt TEXT NOT NULL,
  positionSeconds INTEGER NOT NULL DEFAULT 0,
  durationSeconds INTEGER NOT NULL DEFAULT 0,
  updatedAt TEXT,
  UNIQUE(userId, lessonId)
);

CREATE TABLE IF NOT EXISTS legacy_courses (
  id TEXT PRIMARY KEY,
  title TEXT,
  createdAt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(userEmail);
CREATE INDEX IF NOT EXISTS idx_subscriptions_course ON subscriptions(courseId);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(courseId);
CREATE INDEX IF NOT EXISTS idx_reviews_course ON reviews(courseId);
CREATE INDEX IF NOT EXISTS idx_progress_user_course ON lesson_progress(userId, courseId);
CREATE INDEX IF NOT EXISTS idx_refresh_sessions_user ON refresh_sessions(userId);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actorId TEXT,
  actorEmail TEXT,
  actorRole TEXT,
  action TEXT NOT NULL,
  resourceType TEXT NOT NULL,
  resourceId TEXT,
  metadata TEXT,
  ipAddress TEXT,
  userAgent TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actorId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resourceType, resourceId);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  windowStart TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lesson_bookmarks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  lessonId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  UNIQUE(userId, lessonId)
);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON lesson_bookmarks(userId);
CREATE INDEX IF NOT EXISTS idx_bookmarks_lesson ON lesson_bookmarks(lessonId);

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

CREATE TABLE IF NOT EXISTS recently_viewed (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  viewedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_user ON recently_viewed(userId, viewedAt DESC);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_course ON recently_viewed(courseId);

CREATE TABLE IF NOT EXISTS wishlists (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  UNIQUE(userId, courseId)
);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists(userId);
CREATE INDEX IF NOT EXISTS idx_wishlists_course ON wishlists(courseId);

CREATE TABLE IF NOT EXISTS user_streaks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL UNIQUE,
  currentStreak INTEGER NOT NULL DEFAULT 0,
  longestStreak INTEGER NOT NULL DEFAULT 0,
  lastActivityDate TEXT,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_streaks_user ON user_streaks(userId);

CREATE TABLE IF NOT EXISTS notification_preferences (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL UNIQUE,
  emailEnabled INTEGER NOT NULL DEFAULT 0,
  pushEnabled INTEGER NOT NULL DEFAULT 1,
  categories TEXT,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_prefs_user ON notification_preferences(userId);

CREATE TABLE IF NOT EXISTS user_notification_read (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  notificationId TEXT NOT NULL,
  readAt TEXT NOT NULL,
  UNIQUE(userId, notificationId)
);
CREATE INDEX IF NOT EXISTS idx_read_user ON user_notification_read(userId);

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

CREATE TABLE IF NOT EXISTS teaching_events (
  id TEXT PRIMARY KEY,
  teacherId TEXT NOT NULL,
  title TEXT NOT NULL,
  startsAt TEXT NOT NULL,
  endsAt TEXT NOT NULL,
  type TEXT,
  updatedAt TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_teacher ON teaching_events(teacherId, startsAt);
