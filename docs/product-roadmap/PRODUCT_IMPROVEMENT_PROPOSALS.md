# K-Hub Product Improvement Proposals

**Date:** November 2026
**Source:** Based on `CURRENT_PLATFORM_AUDIT.md` and `WEBSITE_IMPROVEMENT_ROADMAP.md`
**Status:** Proposals only — no implementation approved yet

Each proposal includes: user problem, proposed solution, business value, implementation complexity, database changes, required APIs, frontend components, and dependencies. Complexity is rated Low / Medium / High relative to the existing codebase.

---

## A. Learner Experience

### A1. Video playback position bookmarking

**User problem:** Learners who close a video mid-lesson must manually remember where they stopped. On long videos this is frustrating and causes drop-off.

**Proposed solution:** Add a `position_seconds` (and optional `duration_seconds`) column to `lesson_progress`. The video player reports current time periodically (e.g., every 10s or on pause/seek) via `PATCH /api/progress`. On lesson open, the player resumes at the saved position.

**Business value:** Higher completion rates, better mobile experience (learners switch devices), professional LMS parity.

**Complexity:** Medium

**Database changes:**
- `lesson_progress`: add `position_seconds INTEGER NOT NULL DEFAULT 0`, `duration_seconds INTEGER NOT NULL DEFAULT 0`, `updatedAt TEXT`
- Index: already has `(userId, lessonId)` unique

**Required APIs:**
- `PATCH /api/progress` — upsert position (extend existing `lesson_progress` upsert)
- GET `/api/progress` already returns rows; client reads position

**Frontend components:**
- `CourseAccess.jsx` video player: emit `timeupdate` (throttled) + `pause`/`seeking` → send position
- Resume logic in `getNextLesson`/player: start video at `position_seconds`

**Dependencies:** Existing `lesson_progress` table, `/api/progress` endpoint
**Security:** User can only update their own progress (already enforced by `userId` from JWT)

---

### A2. Lesson bookmarks

**User problem:** Learners cannot mark lessons they want to return to later (e.g., a difficult concept to review). No "save for later" exists.

**Proposed solution:** Add a `lesson_bookmarks` table `(id, userId, lessonId, createdAt, UNIQUE(userId, lessonId))`. API: `GET /api/bookmarks`, `POST /api/bookmarks`, `DELETE /api/bookmarks/:lessonId`. UI: bookmark button on lesson list and player; "Bookmarked lessons" section in My Courses / dashboard.

**Business value:** Encourages return visits, improves review of difficult content.

**Complexity:** Low

**Database changes:** New table `lesson_bookmarks` with index on `(userId, lessonId)`

**Required APIs:** `GET/POST/DELETE /api/bookmarks`

**Frontend components:** Bookmark toggle button (filled/empty star icon), bookmarked-lessons list section

**Dependencies:** None new
**Security:** User-scoped by JWT `sub`

---

### A3. Private lesson notes

**User problem:** Learners have no place to jot down notes tied to a specific lesson. They must use external apps.

**Proposed solution:** Add `lesson_notes` table `(id, userId, lessonId, content TEXT, updatedAt, UNIQUE(userId, lessonId))`. API: `GET/PUT /api/notes/:lessonId`. UI: notes textarea in the lesson player, auto-save on blur.

**Business value:** Differentiates K-Hub as a serious learning tool; increases lesson engagement.

**Complexity:** Low

**Database changes:** New table `lesson_notes`, index on `(userId, lessonId)`

**Required APIs:** `GET/PUT /api/notes/:lessonId` (or reuse `/api/progress`-style endpoint)

**Frontend components:** Notes panel in `CourseAccess.jsx` player, auto-save

**Dependencies:** None new
**Security:** User-scoped; notes are private to the user

---

### A4. Automatic learning progress synchronization

**User problem:** Progress is tracked but there is no explicit "sync across devices" story — it works implicitly via the API, but there is no sync status UI or conflict handling.

**Proposed solution:** This already works server-side (progress stored in D1, keyed by user). Add a small "Last synced" indicator in My Courses and handle offline-optimistic writes with retry.

**Business value:** Confidence for learners switching between phone/desktop.

**Complexity:** Low (mostly UI polish)

**Database changes:** None (uses existing `lesson_progress`)

**Required APIs:** Existing `/api/progress`

**Frontend components:** Sync-status badge in My Courses / dashboard

**Dependencies:** Existing progress API

---

### A5. Course learning paths

**User problem:** Learners must choose courses individually with no guided sequence. No "path" from beginner to advanced.

**Proposed solution:** Add `learning_paths` table and `learning_path_courses` join table (ordered). API: `GET /api/learning-paths`, `GET /api/learning-paths/:id/courses`. UI: dedicated Paths page; path card shows courses in order with progress rollup.

**Business value:** Structured curricula increase enrollment in multiple courses; upsell opportunity.

**Complexity:** Medium

**Database changes:**
- `learning_paths (id, title, description, cover, createdAt, updatedAt)`
- `learning_path_courses (id, pathId, courseId, orderIndex, UNIQUE(pathId, courseId), UNIQUE(pathId, orderIndex))`

**Required APIs:** `GET /api/learning-paths`, `GET /api/learning-paths/:id` (with courses)

**Frontend components:** Paths catalog page, path detail page with course sequence and rollup progress

**Dependencies:** Existing courses table
**Security:** Public read; path management admin-only (future phase)

---

### A6. Course quizzes and assessments

**User problem:** No way to test knowledge within a course. Learning is passive video/reading only.

**Proposed solution:** Add `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_answers` tables. Teacher creates quizzes per course/lesson; learner attempts; auto-grade multiple choice; pass/fail stored.

**Business value:** Active learning, completion certificates can require quiz passing.

**Complexity:** High

**Database changes:** 5 new tables (see Phase 4)

**Required APIs:** `GET/POST/PUT/DELETE /api/quizzes`, `POST /api/quizzes/:id/attempt`, `GET /api/quizzes/:id/attempts`

**Frontend components:** Quiz builder (teacher), quiz player (learner), results view

**Dependencies:** Existing courses/lessons
**Security:** Teacher scoped to own courses; learner attempts user-scoped

---

### A7. Course completion certificates

**User problem:** Learners get no verifiable credential when finishing a course.

**Proposed solution:** When all lessons in a course are completed (and required quizzes passed), issue a `certificates` record `(id, userId, courseId, certificateUrl, issuedAt, verificationCode)`. Generate PDF and store in R2; provide `/certificates/:code` public verification page.

**Business value:** Strong completion motivator; shareable credential; marketing value.

**Complexity:** Medium

**Database changes:** `certificates (id, userId, courseId, verificationCode, pdfKey, issuedAt, UNIQUE(userId, courseId))`

**Required APIs:** `GET /api/certificates` (mine), `GET /api/certificates/:code` (public verify), admin list

**Frontend components:** "Download certificate" button on completed course, verification page

**Dependencies:** Lesson progress completion check; PDF generation (server-side or client library)
**Security:** Verification code unguessable; public verify endpoint reveals only course + name + date

---

### A8. Course-specific Q&A

**User problem:** Learners have questions about lessons but no place to ask. Teacher comments in `Teacher.jsx` are static sample content (not live).

**Proposed solution:** Add `course_questions` and `course_answers` tables. Learners post questions on a course/lesson; teachers (course owner) and admins answer. Threaded display in course detail and teacher portal.

**Business value:** Learner support without email; builds community; reduces admin support load.

**Complexity:** Medium

**Database changes:**
- `course_questions (id, courseId, lessonId, userId, userEmail, title, content, createdAt, updatedAt)`
- `course_answers (id, questionId, userId, userEmail, content, createdAt, updatedAt, isAccepted)`

**Required APIs:** `GET/POST /api/courses/:id/questions`, `POST /api/questions/:id/answers`, `PUT /api/answers/:id/accept`

**Frontend components:** Q&A panel in CourseDetail, question list in Teacher portal

**Dependencies:** Existing courses
**Security:** Questions visible to enrolled users + staff; answers by course teacher or admin

---

### A9. Learning streaks

**User problem:** No gamification; learners have no incentive to return daily.

**Proposed solution:** Track consecutive days with at least one lesson completion. Store `streak` metadata (could be in `settings` per user, or a new `user_streaks` table). Display streak in dashboard.

**Complexity:** Low–Medium

**Database changes:** `user_streaks (id, userId, currentStreak, longestStreak, lastActivityDate, UNIQUE(userId))` — or reuse `settings` key per user

**Required APIs:** `GET /api/streaks` (mine)

**Frontend components:** Streak badge in dashboard

**Dependencies:** Existing `lesson_progress`
**Security:** User-scoped

---

### A10. Recently viewed courses

**User problem:** Learners lose track of courses they browsed but did not enroll in.

**Proposed solution:** `recently_viewed` table `(id, userId, courseId, viewedAt)` capped at N per user. UI: "Recently viewed" carousel on Home / dashboard.

**Complexity:** Low

**Database changes:** `recently_viewed (id, userId, courseId, viewedAt)`

**Required APIs:** `POST /api/recently-viewed`, `GET /api/recently-viewed`

**Frontend components:** Recently-viewed carousel

**Dependencies:** None
**Security:** User-scoped; anonymous users could use localStorage fallback

---

### A11. Course wishlists

**User problem:** No way to save courses of interest for later enrollment.

**Proposed solution:** `wishlists` table `(id, userId, courseId, createdAt, UNIQUE(userId, courseId))`. UI: heart icon on course cards; "My wishlist" section.

**Complexity:** Low

**Database changes:** `wishlists` table

**Required APIs:** `GET/POST/DELETE /api/wishlist`

**Frontend components:** Wishlist toggle on course cards, wishlist page

**Dependencies:** None
**Security:** User-scoped

---

### A12. Personalized notifications & preferences

**User problem:** Notifications exist (`notifications` table) but there is no per-user read state, no preference center, and no email delivery (EMAIL binding unconfigured).

**Proposed solution:** Add `notification_preferences` table (userId, emailEnabled, pushEnabled, categories). Mark notifications as read per user (`user_notifications` read receipts or `handled` per recipient). In-app notification bell with unread count.

**Complexity:** Medium

**Database changes:** `notification_preferences`, optional `user_notification_read` table

**Required APIs:** `GET/PUT /api/notifications/preferences`, `POST /api/notifications/:id/read`

**Frontend components:** Notification bell, preferences page

**Dependencies:** Existing `notifications` table
**Security:** User-scoped

---

### A13. Personalized course recommendations

**User problem:** CourseDetail recommendations are just the first 4 catalog courses — not personalized.

**Proposed solution:** Simple collaborative/content-based recommendations: recommend courses in same category as completed/enrolled courses, or popular courses not yet enrolled. Compute server-side or client-side from existing data.

**Complexity:** Low–Medium

**Database changes:** None (uses existing `lesson_progress`, `subscriptions`, `courses`)

**Required APIs:** `GET /api/recommendations` (mine)

**Frontend components:** "Recommended for you" section on Home/dashboard

**Dependencies:** Existing progress + subscription data
**Security:** User-scoped

---

### A14. Mobile learning experience

**User problem:** Some pages are desktop-first (admin sidebar, teacher sidebar). Mobile course player usable but not optimized.

**Proposed solution:** Responsive QA pass: teacher/admin sidebars on mobile, touch-friendly video controls, bottom navigation for key learner actions, PWA considerations.

**Complexity:** Medium (design effort)

**Database changes:** None

**Required APIs:** None new

**Frontend components:** Mobile nav, responsive teacher/admin layouts

**Dependencies:** Existing Tailwind responsive utilities

---

## B. Teacher Experience

### B1. Teacher analytics dashboard

**User problem:** Teachers see their courses and subscribers but no analytics: completion rates, lesson drop-off, revenue per course.

**Proposed solution:** Teacher-scoped analytics API aggregating `lesson_progress`, `subscriptions`, `reviews` for courses where `author = teacher.email`. UI: completion funnel, top lessons, recent enrollments.

**Business value:** Teachers improve courses based on data; platform retention.

**Complexity:** Medium

**Database changes:** None new

**Required APIs:** `GET /api/teacher/analytics` (course-scoped), `GET /api/teacher/courses/:id/analytics`

**Frontend components:** Analytics tab in Teacher portal

**Dependencies:** Existing progress/subscriptions/reviews
**Security:** Teacher restricted to own courses (already enforced)

---

### B2. Student management & individual progress tracking

**User problem:** Teachers see subscriber emails but not which lessons each student completed.

**Proposed solution:** Teacher-scoped view of `lesson_progress` for their courses: per-student completion %, last activity. Export option.

**Business value:** Teachers can intervene with struggling students.

**Complexity:** Medium

**Database changes:** None new

**Required APIs:** `GET /api/teacher/courses/:id/students`, `GET /api/teacher/courses/:id/students/:userId/progress`

**Frontend components:** Student roster table, per-student progress detail

**Dependencies:** Existing `lesson_progress`
**Security:** Teacher only for own courses; no platform-wide data exposed

---

### B3. Assignment creation and management

**User problem:** No way to assign work outside of lessons.

**Proposed solution:** `assignments` table tied to course/lesson; teacher creates title, instructions, due date; learners submit file/text.

**Complexity:** High

**Database changes:** `assignments`, `assignment_submissions`

**Required APIs:** `GET/POST/PUT/DELETE /api/assignments`, `POST /api/assignments/:id/submit`

**Frontend components:** Assignment builder (teacher), submission form (learner), grading view

**Dependencies:** Existing courses/lessons
**Security:** Teacher own courses; student own submissions

---

### B4. Assignment submissions and grading

**User problem:** (Part of B3) No grading workflow.

**Proposed solution:** Teacher views submissions, assigns grade + feedback; learner sees grade.

**Complexity:** High (with B3)

**Database changes:** (with B3) `assignment_submissions` includes `grade`, `feedback`, `gradedAt`

**Required APIs:** `PUT /api/submissions/:id/grade`

**Frontend components:** Grading table, grade view

**Dependencies:** B3
**Security:** Teacher own courses; student own submission

---

### B5. Quiz creation and management

**User problem:** (See A6) No quiz authoring.

**Proposed solution:** Teacher creates quizzes per course/lesson with multiple-choice questions.

**Complexity:** High

**Database changes:** (with A6) `quizzes`, `quiz_questions`, `quiz_options`

**Required APIs:** `GET/POST/PUT/DELETE /api/quizzes` (teacher-scoped)

**Frontend components:** Quiz builder

**Dependencies:** A6
**Security:** Teacher own courses

---

### B6. Student performance reports

**User problem:** No exportable per-course performance summary.

**Proposed solution:** CSV/PDF report of student completion and quiz grades for a course.

**Complexity:** Medium

**Database changes:** None new

**Required APIs:** `GET /api/teacher/courses/:id/report` (returns JSON; client generates CSV)

**Frontend components:** Report download button

**Dependencies:** B2, B5
**Security:** Teacher own courses

---

### B7. Course announcements

**User problem:** Teachers cannot message enrolled students about a course.

**Proposed solution:** `course_announcements` table; teacher posts; appears in student dashboard/notifications.

**Complexity:** Low–Medium

**Database changes:** `course_announcements (id, courseId, authorId, title, content, publishedAt)`

**Required APIs:** `GET/POST/PUT/DELETE /api/courses/:id/announcements`

**Frontend components:** Announcements in course detail + student dashboard

**Dependencies:** Existing notifications table could be reused
**Security:** Teacher own courses; students see announcements for enrolled courses

---

### B8. Scheduled lesson publishing

**User problem:** Lessons are created and immediately visible (or free/gated). No scheduled publish date.

**Proposed solution:** Add `publishedAt` / `schedulePublishAt` to lessons; gating checks current time.

**Complexity:** Medium

**Database changes:** `lessons`: add `schedulePublishAt TEXT`, `isPublished` (separate from soft-delete)

**Required APIs:** Extend lesson CRUD with schedule fields

**Frontend components:** Publish-date picker in lesson manager

**Dependencies:** Existing lessons
**Security:** Teacher own courses

---

### B9. Teaching calendar

**User problem:** Meeting requests are ad-hoc notifications; no scheduling.

**Proposed solution:** Calendar view of teacher meetings/office hours with time slots.

**Complexity:** Medium–High

**Database changes:** `teaching_events` table

**Required APIs:** `GET/POST/PUT/DELETE /api/teacher/calendar`

**Frontend components:** Calendar component

**Dependencies:** Existing notifications (meeting type)
**Security:** Teacher own calendar

---

### B10. Course feedback management

**User problem:** Reviews exist but no teacher-facing course feedback dashboard beyond static comments.

**Proposed solution:** Teacher sees reviews for their courses with sentiment/count; can respond publicly.

**Complexity:** Low–Medium

**Database changes:** `reviews` add `teacherResponse TEXT`, `respondedAt`

**Required APIs:** `PUT /api/reviews/:id/response`

**Frontend components:** Review management in Teacher portal

**Dependencies:** Existing reviews
**Security:** Teacher own courses

---

## C. Administrator Experience

### C1. Advanced platform analytics

**User problem:** Admin stats are basic counts; no trends, no revenue accuracy (revenue sums course price but ignores installment status/discounts).

**Proposed solution:** Time-series analytics: enrollments over time, revenue by payment status, course popularity, completion rates, churn (half-plan not completed).

**Complexity:** Medium

**Database changes:** None new (aggregations over existing tables)

**Required APIs:** `GET /api/admin/analytics` (time-range params)

**Frontend components:** Admin analytics dashboard with charts

**Dependencies:** Existing subscriptions/progress
**Security:** Admin/sub-admin only

---

### C2. Detailed audit logging

**User problem:** No record of who approved a payment, deleted a course, or changed a subscription. Critical for accountability.

**Proposed solution:** `audit_logs` table `(id, actorId, actorEmail, action, resourceType, resourceId, metadata JSON, ipAddress, createdAt)`. Middleware in Worker logs mutating API calls.

**Complexity:** Medium

**Database changes:** `audit_logs` table with index on `(actorId, createdAt)` and `(resourceType, resourceId)`

**Required APIs:** `GET /api/admin/audit-logs` (staff)

**Frontend components:** Audit log viewer in admin

**Dependencies:** None
**Security:** Admin/sub-admin only; append-only (no update/delete)

---

### C3. Payment transaction management

**User problem:** Payment proofs are screenshots in R2; no transaction reference, no receipt, no reconciliation report.

**Proposed solution:** Add `transactionReference` to subscriptions/payments; receipt generation (PDF); outstanding payment report; payment reminders.

**Complexity:** Medium

**Database changes:** `payments` array items add `transactionReference`; or new `payment_transactions` table

**Required APIs:** `GET /api/admin/payments`, `GET /api/admin/payments/outstanding`, `GET /api/admin/payments/:id/receipt`

**Frontend components:** Payment reconciliation view, receipt download

**Dependencies:** Existing subscriptions
**Security:** Admin/sub-admin only

---

### C4. Student profile management

**User problem:** Admin can soft-delete users but cannot view detailed student profile (enrollments, progress, certificates, support history).

**Proposed solution:** Student profile page aggregating all data for a user.

**Complexity:** Low–Medium

**Database changes:** None new

**Required APIs:** `GET /api/admin/users/:id/profile`

**Frontend components:** Student profile view

**Dependencies:** Existing tables
**Security:** Admin only

---

### C5. Teacher performance analytics

**User problem:** No teacher-level performance metrics.

**Proposed solution:** Per-teacher: course count, enrollment count, completion rate, average review rating.

**Complexity:** Low–Medium

**Database changes:** None new

**Required APIs:** `GET /api/admin/teachers/:id/performance`

**Frontend components:** Teacher performance table

**Dependencies:** Existing data
**Security:** Admin only

---

### C6. Granular staff permissions

**User problem:** Only admin/sub-admin binary; sub-admin cannot delete users/teachers but otherwise similar. No per-resource permissions.

**Proposed solution:** Role/permission system or at minimum clearer sub-admin boundaries.

**Complexity:** Medium

**Database changes:** `staff_permissions` table or `users.role` expansion

**Required APIs:** `GET/PUT /api/admin/staff/:id/permissions`

**Frontend components:** Staff permission editor

**Dependencies:** Existing users table
**Security:** Admin only

---

### C7. Centralized notification management

**User problem:** Notifications exist but no broadcast to all users, no read-status tracking, no preferences.

**Proposed solution:** Broadcast notifications to all users or roles; per-user read state; preferences.

**Complexity:** Medium

**Database changes:** `notification_preferences`, `user_notification_read`

**Required APIs:** `POST /api/admin/notifications/broadcast`, `GET /api/admin/notifications`

**Frontend components:** Broadcast composer, read-status report

**Dependencies:** Existing notifications
**Security:** Admin only

---

### C8. Exportable reports

**User problem:** No way to export data (CSV/PDF) for external analysis.

**Proposed solution:** Export endpoints for subscriptions, progress, users, payments.

**Complexity:** Low

**Database changes:** None new

**Required APIs:** `GET /api/admin/export/:resource` (CSV)

**Frontend components:** Export buttons on admin tables

**Dependencies:** Existing data
**Security:** Admin only

---

### C9. Subscription expiration management

**User problem:** Subscriptions have `active` flag but no expiry date; no expiration handling.

**Proposed solution:** Add `expiresAt` to subscriptions; automated expiry check (via Worker scheduled handler or on access); expiration report.

**Complexity:** Medium

**Database changes:** `subscriptions`: add `expiresAt TEXT`

**Required APIs:** Existing subscription APIs + expiry check logic

**Frontend components:** Expiration report in admin

**Dependencies:** Existing subscriptions
**Security:** Admin only

---

### C10. Refund request management

**User problem:** `refundTerms` exists on courses but no refund request flow.

**Proposed solution:** `refund_requests` table; learner requests; admin approves/rejects.

**Complexity:** Medium

**Database changes:** `refund_requests (id, subscriptionId, userId, reason, status, decidedAt, decidedBy)`

**Required APIs:** `POST /api/refund-requests`, `GET /api/admin/refund-requests`, `PUT /api/admin/refund-requests/:id/decide`

**Frontend components:** Refund request form (learner), review queue (admin)

**Dependencies:** Existing subscriptions
**Security:** Learner own requests; admin all

---

## D. Payment and Subscription Management (improve, do not replace)

Per project constraints, the manual QR payment flow must be preserved. Improvements:

| Improvement | Description | Complexity |
|-------------|-------------|------------|
| Unique transaction references | Each payment gets a reference ID shown to learner and admin | Low |
| Payment history | Per-user payment history page | Low |
| Approval/rejection history | Already partially exists (payments array with status) — formalize | Low |
| Installment tracking | Already exists (half-plan) — add second-installment reminders | Low |
| Outstanding payment report | Admin report of pending/unpaid installments | Low |
| Payment reminders | Notification when installment due / overdue | Medium |
| Receipt generation | PDF receipt on approval | Medium |
| Subscription expiration | `expiresAt` + expiry handling | Medium |
| Refund requests | See C10 | Medium |
| Payment reconciliation | Admin report matching proofs to subscriptions | Medium |

---

## E. Platform-Wide Improvements

| Improvement | Description | Complexity |
|-------------|-------------|------------|
| Global search | Cross-resource search (courses, lessons, blog, news) | Medium |
| Better navigation | Unified header with search; breadcrumbs | Low |
| Search filters | Already good on catalog; add duration, rating | Low |
| Notification center | Bell with unread count, preferences | Medium |
| Help center | Searchable FAQs (already planned in roadmap) | Low |
| Mobile responsiveness | Teacher/admin sidebars, player controls | Medium |
| Accessibility | Audit + fixes (focus, contrast, labels, ARIA) | Medium |
| Performance optimization | Pagination, caching, image optimization | Medium |
| SEO | Meta tags, canonical URLs, sitemap, social tags | Low |
| Empty states | Consistent empty states across pages | Low |
| Error handling | Standardized error UI | Low |
| Design system | Consistent component library | Medium |

---

## F. Future Advanced Capabilities (not for immediate implementation)

| Capability | Architectural requirement |
|------------|--------------------------|
| Live classes | WebRTC or streaming integration; scheduled events table; participant limits |
| Attendance tracking | `attendance` table per live class/session |
| AI learning assistant | Workers AI binding; RAG over course content; chat endpoint |
| AI lesson summarization | Workers AI summarization job after lesson added |
| AI-generated practice questions | Workers AI question generation from lesson content |
| Advanced student analytics | Aggregation over progress + quiz + assignment data |
| Intelligent recommendations | ML-based (or rule-based) recommendation engine |

All future items require the Cloudflare stack to remain (Workers AI binding for AI features). No new database technology.

---

## G. Features NOT recommended for near-term prioritization

| Feature | Reason |
|---------|--------|
| Automatic payment processing (Stripe, etc.) | Explicitly excluded by project constraints; manual QR flow is the business model |
| Full real-time chat | WebSocket `/ws/reviews` exists but is unauthenticated and polling-based; high maintenance, low current demand |
| Localization (Burmese/English) | Large UI effort; value unproven without audience data |
| Newsletter / email marketing | EMAIL binding not configured; needs provider + consent + unsubscribe flow |
| PWA / offline mode | Frontend is SPA; offline requires service worker + sync logic; moderate effort |
| AI capabilities | Requires Workers AI configuration and prompt engineering; future phase |
| Live classes | Requires streaming infrastructure; significant scope |
