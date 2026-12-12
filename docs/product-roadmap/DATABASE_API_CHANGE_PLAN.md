# K-Hub Database & API Change Plan

**Date:** November 2026
**Constraint:** Cloudflare D1 only. Additive, versioned migrations in `worker/d1-migrations/`. No new tables without a feature. Reuse existing tables where possible.

This plan maps every approved roadmap feature to: existing reusable tables, new tables, relationships, indexes, migration strategy, API endpoints, validation, responses, and permissions.

---

## Conventions

- Migration files: `worker/d1-migrations/NNNN_description.sql`, continuing from `0004_course_decision_metadata.sql`
- All migrations additive (no `DROP TABLE`, no destructive `ALTER`)
- Timestamps as ISO 8601 TEXT
- Soft-delete (`deletedAt`) on user-facing content; hard-delete on audit/log tables
- API: `POST/PUT/DELETE` require auth; `GET` per-resource rules
- Validation: manual checks in Worker (existing pattern), no new validation library unless needed
- Responses: `{ message, ...data }` with HTTP status codes

---

## Phase 0 — Stabilization

### P0-1: Access token hardening

**Existing tables reused:** `users`, `refresh_sessions`

**New tables:** None required in Phase 0. (Optional: short-lived access-JTI revocation store can be added later.)

**Relationships:** None new.

**Indexes:**
- `CREATE INDEX IF NOT EXISTS idx_refresh_sessions_user ON refresh_sessions(userId);`

**Migration:** `0005_auth_hardening.sql` — index only.

**API changes:** None to D1 schema; frontend `src/utils/auth.js` and `src/api/request.js` change token storage (access in memory, not localStorage). Logout revokes refresh session (already) and should clear access.

**Validation:** N/A.

**Responses:** N/A.

**Permissions:** N/A (frontend-only).

---

### P0-2: R2 media access control

**Existing tables reused:** `uploads`, `lessons`, `subscriptions`, `users`

**New tables:** None.

**Indexes:** None new (existing `idx_lessons_course`, `idx_subscriptions_user`, `idx_subscriptions_course` support access checks).

**Migration:** None.

**API changes:**
- `GET /r2/:key` — add auth check: resolve upload, then verify requester is enrolled in the course using the media, or is staff. Return 401/403 if not authorized.
- Alternative: keep public `/r2/:key` for course covers (public) but gate lesson videos/PDFs through `/api/media/:key`.

**Validation:** Validate the requester's JWT; check enrollment via `subscriptions` + `lessons.courseId`.

**Responses:** `200` with object, or `401`/`403`/`404`.

**Permissions:** Learner must have `full`/`half`/`free` access to the lesson's course; staff always.

---

### P0-3: Rate limiting hardening

**Existing tables reused:** None (could use D1 table `rate_limits`).

**New tables (optional):** `rate_limits (key TEXT PRIMARY KEY, count INTEGER, windowStart TEXT, updatedAt TEXT)` — if distributed limiting needed.

**Migration:** `0006_rate_limits.sql` (optional, only if in-memory Map deemed insufficient).

**API changes:** Middleware in Worker checks/increments counter before sensitive endpoints (auth, uploads, subscriptions).

**Validation:** N/A.

**Responses:** `429` when limited.

**Permissions:** All.

---

### P0-4: File upload validation

**Existing tables reused:** `uploads`

**New tables:** None.

**Indexes:** None.

**Migration:** None.

**API changes:** `POST /api/uploads`, `POST /api/uploads/pdf`:
- Enforce max size (e.g., 100MB PDF, 500MB video, 10MB image)
- Validate MIME type against allowlist (pdf, mp4, webm, png, jpg)
- Reject with `413` or `400`

**Validation:** `bytes.byteLength` check + `contentType` allowlist.

**Responses:** `400`/`413` with message.

**Permissions:** Authenticated staff/teacher/user (existing roles).

---

### P0-5: Password recovery email configuration

**Existing tables reused:** `password_reset_tokens`, `email_verification_tokens`

**New tables:** None.

**Migration:** None.

**API changes:** No code change; requires Cloudflare `EMAIL` binding + `PASSWORD_RESET_FROM` var configured in production. Document that flow returns 503 until configured.

**Validation:** Existing.

**Responses:** Existing (503 when unconfigured).

**Permissions:** Public (email-based, no account enumeration).

---

### P0-6: Refresh session cleanup & index

**Existing tables reused:** `refresh_sessions`

**New tables:** None.

**Indexes:** `idx_refresh_sessions_user` (see P0-1).

**Migration:** `0005_auth_hardening.sql` (combined with P0-1).

**API changes:** Add periodic cleanup of expired/revoked sessions (on-request or Cron Trigger).

**Validation:** N/A.

**Responses:** N/A.

**Permissions:** System.

---

### P0-7: Audit logging foundation

**Existing tables reused:** `users` (for actor)

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actorId TEXT,
  actorEmail TEXT,
  actorRole TEXT,
  action TEXT NOT NULL,           -- e.g. 'subscription.approve', 'course.delete', 'user.delete'
  resourceType TEXT NOT NULL,     -- 'subscription', 'course', 'user', 'teacher'
  resourceId TEXT,
  metadata TEXT,                  -- JSON
  ipAddress TEXT,
  userAgent TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actorId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resourceType, resourceId);
```

**Relationships:** `actorId` → `users.id` (logical, no FK constraint — D1 doesn't enforce FKs strictly; keep logical).

**Migration:** `0007_audit_logs.sql`.

**API changes:** Worker middleware writes an audit log entry on every mutating staff action (approve/reject payment, course create/update/delete, user create/delete, teacher create/update/delete, subscription update).

**Validation:** Action/resourceType must be from allowlist.

**Responses:** Audit writes are fire-and-behind; don't fail the primary request if logging fails (log error internally).

**Permissions:** Admin/sub-admin actors; read via `GET /api/admin/audit-logs` (admin only).

---

### P0-8: Auth test coverage

**Existing tables reused:** None.

**Migration:** None.

**API changes:** Populate `worker/tests/auth.test.js` (currently 0 lines) with login, refresh, validation, rate-limit tests.

**Validation:** N/A.

**Permissions:** N/A.

---

### P0-9: Subscription data consistency

**Existing tables reused:** `subscriptions`

**New tables:** None.

**New columns:**
```sql
ALTER TABLE subscriptions ADD COLUMN expiresAt TEXT;
```

**Indexes:** None new beyond existing `idx_subscriptions_user`, `idx_subscriptions_course`.

**Migration:** `0008_subscription_expiry.sql`.

**API changes:** `POST /api/subscriptions` sets `expiresAt` (e.g., 1 year from activation, or null for lifetime). Access check `getAccessLevel` considers expiry: if `expiresAt` < now, treat as expired unless renewed.

**Validation:** `expiresAt` must be future date if provided.

**Responses:** Subscription object includes `expiresAt`.

**Permissions:** Staff set expiry; learners read own.

---

### P0-10: Review purchase verification

**Existing tables reused:** `reviews`, `subscriptions`, `lesson_progress`

**New tables:** None.

**New column:**
```sql
ALTER TABLE reviews ADD COLUMN verifiedPurchase INTEGER NOT NULL DEFAULT 0;
```

**Migration:** `0009_review_verification.sql`.

**API changes:** `POST /api/reviews` — set `verifiedPurchase = 1` only if the user has an active/completed subscription for the course. `GET /api/reviews` returns the flag.

**Validation:** Rating 1-5; comment required.

**Responses:** Review object with `verifiedPurchase`.

**Permissions:** User creates own review; can only set verified if actually enrolled.

---

## Phase 1 — Learner Experience

### P1-1: Video playback position bookmarking

**Existing tables reused:** `lesson_progress`

**New tables:** None.

**New columns:**
```sql
ALTER TABLE lesson_progress ADD COLUMN positionSeconds INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lesson_progress ADD COLUMN durationSeconds INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lesson_progress ADD COLUMN updatedAt TEXT;
```

**Migration:** `0010_progress_position.sql`.

**API changes:**
- `PATCH /api/progress` — upsert lesson progress including `positionSeconds`, `durationSeconds`, `completedAt`.
- `GET /api/progress` already returns rows; client reads `positionSeconds`.

**Validation:** `lessonId` required; `positionSeconds` >= 0.

**Responses:** `{ id, userId, courseId, lessonId, positionSeconds, completedAt, updatedAt }`.

**Permissions:** User can only write their own progress (`userId` from JWT).

---

### P1-2: Lesson bookmarks

**Existing tables reused:** `users`, `lessons`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS lesson_bookmarks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  lessonId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  UNIQUE(userId, lessonId)
);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON lesson_bookmarks(userId);
```

**Migration:** `0011_lesson_bookmarks.sql`.

**API changes:**
- `GET /api/bookmarks` — list user's bookmarked lessons (with lesson details).
- `POST /api/bookmarks` — `{ lessonId }` → create.
- `DELETE /api/bookmarks/:lessonId` — remove.

**Validation:** `lessonId` must exist; user doesn't already bookmark it.

**Responses:** Bookmark object; `201` on create.

**Permissions:** User-scoped.

---

### P1-3: Private lesson notes

**Existing tables reused:** `users`, `lessons`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS lesson_notes (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  lessonId TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updatedAt TEXT NOT NULL,
  UNIQUE(userId, lessonId)
);
CREATE INDEX IF NOT EXISTS idx_notes_user ON lesson_notes(userId);
```

**Migration:** `0012_lesson_notes.sql`.

**API changes:**
- `GET /api/notes/:lessonId` — get user's note for a lesson.
- `PUT /api/notes/:lessonId` — `{ content }` → upsert.

**Validation:** `content` length limit (e.g., 10,000 chars).

**Responses:** Note object.

**Permissions:** User-scoped; notes private.

---

### P1-4: Recently viewed courses

**Existing tables reused:** `users`, `courses`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS recently_viewed (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  viewedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recently_viewed_user ON recently_viewed(userId, viewedAt DESC);
```

**Migration:** `0013_recently_viewed.sql`.

**API changes:**
- `POST /api/recently-viewed` — `{ courseId }` → insert (cap per user, e.g., 50; delete oldest).
- `GET /api/recently-viewed` — list user's recent courses.

**Validation:** `courseId` must exist.

**Permissions:** User-scoped. Anonymous users: localStorage fallback (no DB).

---

### P1-5: Course wishlists

**Existing tables reused:** `users`, `courses`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS wishlists (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  UNIQUE(userId, courseId)
);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists(userId);
```

**Migration:** `0014_wishlists.sql`.

**API changes:**
- `GET /api/wishlist` — list user's wishlisted courses.
- `POST /api/wishlist` — `{ courseId }` → create.
- `DELETE /api/wishlist/:courseId` — remove.

**Permissions:** User-scoped.

---

### P1-6: Notification center + preferences

**Existing tables reused:** `notifications`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS notification_preferences (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  emailEnabled INTEGER NOT NULL DEFAULT 0,
  pushEnabled INTEGER NOT NULL DEFAULT 1,
  categories TEXT,  -- JSON array of category names
  updatedAt TEXT NOT NULL,
  UNIQUE(userId)
);
CREATE TABLE IF NOT EXISTS user_notification_read (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  notificationId TEXT NOT NULL,
  readAt TEXT NOT NULL,
  UNIQUE(userId, notificationId)
);
CREATE INDEX IF NOT EXISTS idx_prefs_user ON notification_preferences(userId);
CREATE INDEX IF NOT EXISTS idx_read_user ON user_notification_read(userId);
```

**Migration:** `0015_notifications_preferences.sql`.

**API changes:**
- `GET /api/notifications/preferences` — get user's prefs.
- `PUT /api/notifications/preferences` — update.
- `GET /api/notifications/unread-count` — count unread for user.
- `POST /api/notifications/:id/read` — mark read.
- Existing `GET/POST/PUT /api/notifications` extended with read-state.

**Permissions:** User-scoped; staff see all.

---

### P1-7: Course Q&A

**Existing tables reused:** `courses`, `lessons`, `users`

**New tables:**
```sql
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
```

**Migration:** `0016_course_qa.sql`.

**API changes:**
- `GET /api/courses/:courseId/questions` — list questions (enrolled users + staff).
- `POST /api/courses/:courseId/questions` — create (authenticated users).
- `POST /api/questions/:questionId/answers` — create answer (teacher of course or staff).
- `PUT /api/answers/:answerId/accept` — mark accepted (question author or staff).

**Validation:** `title`/`content` required; length limits.

**Responses:** Question/answer objects with author info.

**Permissions:** Questions visible to enrolled users + staff; answers by course teacher or staff only.

---

### P1-8: Learning streaks

**Existing tables reused:** `users`, `lesson_progress`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS user_streaks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL UNIQUE,
  currentStreak INTEGER NOT NULL DEFAULT 0,
  longestStreak INTEGER NOT NULL DEFAULT 0,
  lastActivityDate TEXT,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_streaks_user ON user_streaks(userId);
```

**Migration:** `0017_user_streaks.sql`.

**API changes:**
- `GET /api/streaks` — return user's streak.
- Streak computed on each `PATCH /api/progress`: compare `completedAt` date to `lastActivityDate`; increment or reset.

**Validation:** N/A.

**Responses:** `{ currentStreak, longestStreak }`.

**Permissions:** User-scoped.

---

### P1-9: Personalized recommendations

**Existing tables reused:** `courses`, `lesson_progress`, `subscriptions`, `categories`

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/recommendations` — return courses in same categories as user's completed/enrolled courses, excluding already-enrolled, ordered by popularity/rating.

**Validation:** N/A.

**Responses:** Array of course objects.

**Permissions:** User-scoped.

---

## Phase 2 — Teacher Experience

### P2-1: Teacher analytics

**Existing tables reused:** `courses`, `lesson_progress`, `subscriptions`, `reviews`, `users`

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/teacher/analytics` — aggregated stats for teacher's courses: enrollment count, completion rate, average rating, revenue estimate.
- `GET /api/teacher/courses/:courseId/analytics` — per-course breakdown.

**Validation:** Teacher must own the course (`author` = user email or `instructorId`).

**Permissions:** Teacher restricted to own courses; 403 otherwise.

---

### P2-2: Student management & progress

**Existing tables reused:** `courses`, `lesson_progress`, `subscriptions`, `users`

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/teacher/courses/:courseId/students` — list enrolled students with subscription status.
- `GET /api/teacher/courses/:courseId/students/:userId/progress` — that student's lesson completions.

**Permissions:** Teacher owns course. **Never** return platform-wide student data.

---

### P2-3: Assignments

**Existing tables reused:** `courses`, `lessons`, `users`

**New tables:**
```sql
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
CREATE TABLE IF NOT EXISTS assignment_submissions (
  id TEXT PRIMARY KEY,
  assignmentId TEXT NOT NULL,
  userId TEXT NOT NULL,
  userEmail TEXT NOT NULL,
  content TEXT,
  fileKey TEXT,          -- R2 key
  fileUrl TEXT,
  grade INTEGER,
  feedback TEXT,
  submittedAt TEXT NOT NULL,
  gradedAt TEXT,
  gradedBy TEXT,
  UNIQUE(assignmentId, userId)
);
CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(courseId);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON assignment_submissions(assignmentId);
CREATE INDEX IF NOT EXISTS idx_submissions_user ON assignment_submissions(userId);
```

**Migration:** `0020_assignments.sql`.

**API changes:**
- `GET/POST/PUT/DELETE /api/assignments` (teacher owns course)
- `GET /api/assignments/:assignmentId/submissions` (teacher)
- `POST /api/assignments/:assignmentId/submit` (learner) — `{ content, fileKey }`
- `PUT /api/submissions/:submissionId/grade` (teacher) — `{ grade, feedback }`

**Validation:** `title` required; `dueDate` future if set; grade 0-100.

**Permissions:** Teacher creates/grades own-course assignments; learner submits own.

---

### P2-4: Quizzes (authoring)

**Existing tables reused:** `courses`, `lessons`, `users`

**New tables:**
```sql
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
```

**Migration:** `0021_quizzes.sql`.

**API changes:**
- `GET/POST/PUT/DELETE /api/quizzes` (teacher)
- `GET /api/quizzes/:quizId/questions` (public for enrolled)
- `POST /api/quizzes/:quizId/attempt` (learner) — submit answers, auto-grade
- `GET /api/quizzes/:quizId/attempts` (teacher; learner own)

**Permissions:** Teacher creates quizzes for own courses; learners attempt quizzes for enrolled courses.

---

### P2-5: Student performance reports

**Existing tables reused:** All Phase 2 tables.

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/teacher/courses/:courseId/report` — JSON report (client renders CSV): students, completion %, quiz grades, assignment grades.

**Permissions:** Teacher owns course.

---

### P2-6: Course announcements

**Existing tables reused:** `courses`, `users`, `notifications` (could reuse, but dedicated table cleaner)

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS course_announcements (
  id TEXT PRIMARY KEY,
  courseId TEXT NOT NULL,
  authorId TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  publishedAt TEXT NOT NULL,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_announcements_course ON course_announcements(courseId, publishedAt DESC);
```

**Migration:** `0022_announcements.sql`.

**API changes:**
- `GET/POST/PUT/DELETE /api/courses/:courseId/announcements`
- `GET /api/courses/:courseId/announcements` visible to enrolled students.

**Permissions:** Teacher creates own-course announcements; students read enrolled-course announcements.

---

### P2-7: Scheduled lesson publishing

**Existing tables reused:** `lessons`

**New columns:**
```sql
ALTER TABLE lessons ADD COLUMN schedulePublishAt TEXT;
ALTER TABLE lessons ADD COLUMN isPublished INTEGER NOT NULL DEFAULT 1;
```

**Migration:** `0023_lesson_scheduling.sql`.

**API changes:** Lesson CRUD extended with `schedulePublishAt`/`isPublished`. Lesson gating (`applyLessonGating`) checks publish time: unpublished/future lessons locked for non-staff.

**Permissions:** Teacher sets schedule on own courses.

---

### P2-8: Teaching calendar

**Existing tables reused:** `users`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS teaching_events (
  id TEXT PRIMARY KEY,
  teacherId TEXT NOT NULL,
  title TEXT NOT NULL,
  startsAt TEXT NOT NULL,
  endsAt TEXT NOT NULL,
  type TEXT, -- 'office_hours', 'meeting'
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_teacher ON teaching_events(teacherId, startsAt);
```

**Migration:** `0024_teaching_calendar.sql`.

**API changes:** `GET/POST/PUT/DELETE /api/teacher/calendar`.

**Permissions:** Teacher own events.

---

### P2-9: Course feedback (teacher responses)

**Existing tables reused:** `reviews`

**New columns:**
```sql
ALTER TABLE reviews ADD COLUMN teacherResponse TEXT;
ALTER TABLE reviews ADD COLUMN respondedAt TEXT;
```

**Migration:** `0025_review_response.sql`.

**API changes:** `PUT /api/reviews/:id/response` — `{ teacherResponse }` (teacher of course or staff).

**Permissions:** Teacher of course or staff.

---

## Phase 3 — Administrator Experience

### P3-1: Advanced platform analytics

**Existing tables reused:** `courses`, `subscriptions`, `users`, `lesson_progress`, `reviews`

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/admin/analytics?range=30d` — time-series: enrollments/day, revenue/day, new users, course completions.

**Permissions:** Admin/sub-admin.

---

### P3-2: Payment transaction management

**Existing tables reused:** `subscriptions`

**New tables (option A — extend payments array):** Add `transactionReference` to payment objects in `subscriptions.payments` JSON (no schema change).

**New tables (option B — dedicated):**
```sql
CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  subscriptionId TEXT NOT NULL,
  userEmail TEXT NOT NULL,
  courseId TEXT NOT NULL,
  amount TEXT,
  reference TEXT UNIQUE NOT NULL,
  status TEXT, -- 'pending','approved','rejected'
  screenshotKey TEXT, -- R2 key
  reviewedAt TEXT,
  reviewedBy TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transactions_sub ON payment_transactions(subscriptionId);
CREATE INDEX IF NOT EXISTS idx_transactions_ref ON payment_transactions(reference);
```

**Migration:** `0026_payment_transactions.sql` (option B).

**API changes:**
- `GET /api/admin/payments` — list all transactions with filters.
- `GET /api/admin/payments/outstanding` — pending/unpaid.
- `GET /api/admin/payments/:id/receipt` — receipt data/PDF.
- `GET /api/payments/history` — learner own history.

**Permissions:** Admin all; learner own.

---

### P3-3: Student profile management

**Existing tables reused:** `users`, `subscriptions`, `lesson_progress`, `certificates`, `notifications`

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/admin/users/:id/profile` — aggregate: enrollments, progress, certificates, support history.

**Permissions:** Admin only.

---

### P3-4: Teacher performance analytics

**Existing tables reused:** `courses`, `subscriptions`, `reviews`, `users`, `teachers`

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/admin/teachers/:teacherId/performance` — course count, enrollments, completion rate, avg rating.

**Permissions:** Admin only.

---

### P3-5: Granular staff permissions

**Existing tables reused:** `users`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS staff_permissions (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL UNIQUE,
  permissions TEXT, -- JSON array
  updatedAt TEXT NOT NULL
);
```

**Migration:** `0027_staff_permissions.sql`.

**API changes:**
- `GET/PUT /api/admin/staff/:userId/permissions`.

**Permissions:** Admin only.

---

### P3-6: Centralized notification management

**Existing tables reused:** `notifications`

**New tables:** (Phase 1 `notification_preferences`, `user_notification_read`)

**Migration:** None new.

**API changes:**
- `POST /api/admin/notifications/broadcast` — send to all users or role.
- `GET /api/admin/notifications` — all with read stats.

**Permissions:** Admin only.

---

### P3-7: Exportable reports

**Existing tables reused:** All relevant.

**New tables:** None.

**Migration:** None.

**API changes:**
- `GET /api/admin/export/:resource` — CSV (subscriptions, progress, users, payments).

**Permissions:** Admin only.

---

### P3-8: Subscription expiration management

**Existing tables reused:** `subscriptions` (expiresAt added in P0-9)

**New tables:** None.

**Migration:** Already P0-9.

**API changes:**
- Access check treats `expiresAt` < now as expired.
- `GET /api/admin/subscriptions/expiring` — list expiring soon.
- Cron Trigger or on-request expiry job.

**Permissions:** Admin for report; system for access gating.

---

### P3-9: Refund request management

**Existing tables reused:** `subscriptions`, `users`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS refund_requests (
  id TEXT PRIMARY KEY,
  subscriptionId TEXT NOT NULL,
  userId TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  decidedAt TEXT,
  decidedBy TEXT,
  decidedNote TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_refunds_user ON refund_requests(userId);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON refund_requests(status);
```

**Migration:** `0028_refund_requests.sql`.

**API changes:**
- `POST /api/refund-requests` (learner)
- `GET /api/admin/refund-requests` (staff)
- `PUT /api/admin/refund-requests/:id/decide` (staff) — `{ status, decidedNote }`

**Permissions:** Learner own requests; staff all.

---

## Phase 4 — Complete LMS

### P4-1: Certificates

**Existing tables reused:** `users`, `courses`, `lesson_progress`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  verificationCode TEXT NOT NULL UNIQUE,
  pdfKey TEXT,
  pdfUrl TEXT,
  issuedAt TEXT NOT NULL,
  UNIQUE(userId, courseId)
);
CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(userId);
CREATE INDEX IF NOT EXISTS idx_certificates_code ON certificates(verificationCode);
```

**Migration:** `0029_certificates.sql`.

**API changes:**
- `GET /api/certificates` — learner own.
- `POST /api/certificates` (system) — issue on course completion (server checks all lessons completed + quiz pass if required).
- `GET /api/certificates/:code` — public verification (returns course, learner name, date; no email).
- `GET /api/admin/certificates` — staff list.

**Permissions:** Learner own; public verify by code; staff list.

---

### P4-2: Learning paths

**Existing tables reused:** `courses`, `users`, `lesson_progress`

**New tables:**
```sql
CREATE TABLE IF NOT EXISTS learning_paths (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  cover TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS learning_path_courses (
  id TEXT PRIMARY KEY,
  pathId TEXT NOT NULL,
  courseId TEXT NOT NULL,
  orderIndex INTEGER NOT NULL DEFAULT 0,
  UNIQUE(pathId, courseId),
  UNIQUE(pathId, orderIndex)
);
CREATE INDEX IF NOT EXISTS idx_path_courses_path ON learning_path_courses(pathId, orderIndex);
```

**Migration:** `0030_learning_paths.sql`.

**API changes:**
- `GET /api/learning-paths` — catalog.
- `GET /api/learning-paths/:id` — with courses + user progress rollup.

**Permissions:** Public read; management admin-only (future).

---

## Migration Summary (suggested numbering)

| # | File | Phase |
|---|------|-------|
| 0005 | `auth_hardening.sql` | 0 |
| 0006 | `rate_limits.sql` | 0 (optional) |
| 0007 | `audit_logs.sql` | 0 |
| 0008 | `subscription_expiry.sql` | 0 |
| 0009 | `review_verification.sql` | 0 |
| 0010 | `progress_position.sql` | 1 |
| 0011 | `lesson_bookmarks.sql` | 1 |
| 0012 | `lesson_notes.sql` | 1 |
| 0013 | `recently_viewed.sql` | 1 |
| 0014 | `wishlists.sql` | 1 |
| 0015 | `notifications_preferences.sql` | 1 |
| 0016 | `course_qa.sql` | 1 |
| 0017 | `user_streaks.sql` | 1 |
| 0018 | (reserved) | — |
| 0019 | (reserved) | — |
| 0020 | `assignments.sql` | 2 |
| 0021 | `quizzes.sql` | 2 |
| 0022 | `announcements.sql` | 2 |
| 0023 | `lesson_scheduling.sql` | 2 |
| 0024 | `teaching_calendar.sql` | 2 |
| 0025 | `review_response.sql` | 2 |
| 0026 | `payment_transactions.sql` | 3 |
| 0027 | `staff_permissions.sql` | 3 |
| 0028 | `refund_requests.sql` | 3 |
| 0029 | `certificates.sql` | 4 |
| 0030 | `learning_paths.sql` | 4 |

## Migration safety notes

- Test every migration locally: `npm run db:migrate:local`
- Never run `DROP TABLE` in production migrations
- Keep `worker/schema.sql` canonical in sync with migrations (local setup uses it)
- Add indexes concurrently is not supported in D1; index creation on large tables locks briefly — schedule during low-traffic windows
- Back up production D1 before applying any migration (export via Wrangler)
