# K-Hub Development Roadmap

**Date:** November 2026
**Based on:** `CURRENT_PLATFORM_AUDIT.md`, `PRODUCT_IMPROVEMENT_PROPOSALS.md`
**Constraint:** Cloudflare-only stack (D1, R2, Workers). No new technology. Manual QR payments preserved. No production changes without explicit approval.

---

## Prioritization Method

| Priority | Definition |
|----------|------------|
| **P0** | Critical: security, reliability, data integrity, or broken existing functionality |
| **P1** | High-value learner/teacher improvements on existing flows |
| **P2** | Important LMS capabilities (certificates, quizzes, Q&A, teacher analytics) |
| **P3** | Advanced / future expansion (AI, live classes, advanced recommendations) |

Each feature is also scored on user impact, business value, technical complexity, risk, dependencies, and maintenance.

---

## Phase 0 — Existing Platform Stabilization

**Objectives:** Fix verified security weaknesses, close broken paths, harden data integrity, and stabilize the current codebase before adding new features.

**Features (P0):**
1. **Access token storage hardening** — Move access token out of localStorage to HttpOnly-only or short-lived in-memory; add access-token revocation on logout/password change.
2. **R2 media access control** — Add authorization check on `/r2/:key` GET so only enrolled users/staff can fetch lesson media; or issue signed short-lived URLs.
3. **Rate limiting hardening** — Replace in-memory `Map` with a distributed or D1-backed counter (or at minimum document the per-isolate limitation and add IP-based limits on sensitive endpoints).
4. **File upload validation** — Enforce server-side file size limits and MIME-type validation on `/api/uploads` and `/api/uploads/pdf`.
5. **Password recovery email** — Configure `EMAIL` binding + `PASSWORD_RESET_FROM`, or clearly disable/hide the flow until configured (currently returns 503 silently to some paths).
6. **Refresh token cleanup** — Index `refresh_sessions(userId)` for revocation performance; purge expired sessions.
7. **Audit logging foundation** — `audit_logs` table + Worker middleware logging mutations (approve/reject payment, course delete, user delete).
8. **Fix empty `/worker/tests/auth.test.js`** — Add auth test coverage (login/refresh/validation).
9. **Subscription data consistency** — Add unique constraint / application-level guard against duplicate `(userEmail, courseId)` active subscriptions; add `expiresAt` to subscriptions.
10. **Review purchase verification** — Add `verifiedPurchase` flag to reviews (only enrolled/completed users can mark verified).

**Technical requirements:**
- D1 migration(s) for new columns/indexes/tables
- Worker middleware for audit logging
- R2 access policy change
- No frontend architecture change

**Database changes:**
- `refresh_sessions`: index on `userId`
- `subscriptions`: add `expiresAt TEXT`
- `reviews`: add `verifiedPurchase INTEGER DEFAULT 0`
- New `audit_logs` table

**API changes:**
- `/r2/:key` — add auth check
- Auth endpoints — revoke access token on logout (track access JTI or shorten TTL)
- Mutating endpoints — write audit log entries

**Frontend changes:**
- `src/utils/auth.js` — token storage change
- `src/api/request.js` — handle revocation / 401 on revoked access

**Security considerations:** Access-token exfiltration via XSS; direct R2 URL guessing; rate-limit bypass; upload abuse.

**Dependencies:** None (foundational)

**Acceptance criteria:**
- Access token not readable via `document.cookie`/localStorage XSS path
- `/r2/:key` returns 401/403 for unauthorized keys
- Uploads larger than limit rejected with 413
- Password reset email sends when EMAIL binding configured (local: clearly documented as unavailable)
- Audit log entries created for payment approval/rejection, course/user deletion
- Auth tests pass

**Testing requirements:** Unit tests for auth, R2 auth, rate limiting; integration test for payment approval flow; security review of R2 access.

**Estimated complexity:** High (foundational security work across multiple layers)

---

## Phase 1 — Learner Experience

**Objectives:** Make the learning experience engaging, continuous, and supportive. Improve the dashboard, video playback, progress, bookmarks, notes, notifications, and course Q&A.

**Features (P1):**
1. **Video playback position bookmarking** (`A1`) — `position_seconds` on `lesson_progress`; player resumes at saved position.
2. **Lesson bookmarks** (`A2`) — save lessons for later; bookmarked section in dashboard.
3. **Private lesson notes** (`A3`) — per-lesson notes autosaved in the player.
4. **Progress synchronization UI** — "Last synced" indicator + resume-to-next-incomplete lesson (already partially in `MyCourses.jsx`; polish).
5. **Recently viewed courses** (`A10`) — carousel on Home/dashboard.
6. **Course wishlists** (`A11`) — heart icon + wishlist page.
7. **Notification center + preferences** (`A12`) — in-app bell, read state, preferences.
8. **Course-specific Q&A** (`A8`) — questions/answers on courses; teacher answers.
9. **Learning streaks** (`A9`) — consecutive-day streak badge.
10. **Personalized recommendations** (`A13`) — "Recommended for you" based on category/enrollment.

**Technical requirements:**
- New D1 tables: `lesson_bookmarks`, `lesson_notes`, `recently_viewed`, `wishlists`, `course_questions`, `course_answers`, `user_streaks`, `notification_preferences`, `user_notification_read`
- New API endpoints for each
- Frontend components for each feature

**Database changes:** 9 new tables (+ columns on `lesson_progress` for position)

**API changes:**
- `PATCH /api/progress` (position upsert)
- `GET/POST/DELETE /api/bookmarks`
- `GET/PUT /api/notes/:lessonId`
- `GET/POST/DELETE /api/wishlist`
- `POST/GET /api/recently-viewed`
- `GET/POST /api/courses/:id/questions`, `POST /api/questions/:id/answers`
- `GET /api/streaks`, `GET/PUT /api/notifications/preferences`

**Frontend changes:**
- `CourseAccess.jsx` — position tracking, notes panel, bookmark toggle
- `MyCourses.jsx` / `UserDashboard.jsx` — bookmarks, wishlist, recently viewed, streak badge
- `CourseDetail.jsx` — Q&A panel, recommendations
- New `NotificationBell` component

**Security considerations:** All user-scoped by JWT `sub`; Q&A visibility limited to enrolled users + staff; position data is non-sensitive.

**Dependencies:** Phase 0 complete (auth hardening, R2 access control)

**Acceptance criteria:**
- Video resumes at last position on reload/device switch
- Bookmark persists and appears in dashboard
- Notes autosave and retrieve per lesson
- Q&A: learner posts question, teacher answer appears
- Notification bell shows unread count; preferences respected

**Testing requirements:** Frontend component tests for player/bookmarks/notes; API tests for each new endpoint; role-based access test for Q&A visibility.

**Estimated complexity:** Medium–High (many small features, shared pattern)

---

## Phase 2 — Teacher Experience

**Objectives:** Give teachers actionable insights into their students and tools to manage courses, assessments, and communication. Teachers must only see their own courses' data — never platform-wide admin data.

**Features (P2):**
1. **Teacher analytics dashboard** (`B1`) — completion rates, lesson drop-off, enrollment trends for own courses.
2. **Student management & individual progress** (`B2`) — per-student completion % and last activity for own courses.
3. **Assignment creation & grading** (`B3`, `B4`) — assignments with file/text submissions, grading, feedback.
4. **Quiz creation & management** (`B5`, part of `A6`) — multiple-choice quizzes per course/lesson.
5. **Student performance reports** (`B6`) — exportable per-course report.
6. **Course announcements** (`B7`) — teacher-to-students messages.
7. **Scheduled lesson publishing** (`B8`) — `schedulePublishAt` on lessons.
8. **Teaching calendar** (`B9`) — meeting/office-hours scheduling.
9. **Course feedback management** (`B10`) — teacher responses to reviews.

**Technical requirements:**
- New D1 tables: `assignments`, `assignment_submissions`, `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_answers`, `course_announcements`, `teaching_events`
- Columns: `lessons.schedulePublishAt`, `reviews.teacherResponse`
- Teacher-scoped API endpoints (filter by `author`/`instructorId`)

**Database changes:** 9 new tables + 2 columns

**API changes:**
- `GET /api/teacher/analytics`, `GET /api/teacher/courses/:id/analytics`
- `GET /api/teacher/courses/:id/students`, `.../students/:userId/progress`
- `GET/POST/PUT/DELETE /api/assignments`, `POST /api/assignments/:id/submit`, `PUT /api/submissions/:id/grade`
- `GET/POST/PUT/DELETE /api/quizzes`, `POST /api/quizzes/:id/attempt`
- `GET/POST/PUT/DELETE /api/courses/:id/announcements`
- `GET/POST/PUT/DELETE /api/teacher/calendar`
- Lesson CRUD extended with `schedulePublishAt`
- `PUT /api/reviews/:id/response`

**Frontend changes:**
- Teacher portal: analytics tab, student roster, assignment/quiz builders, announcements, calendar
- Lesson manager: schedule-publish picker

**Security considerations:** **Critical** — every teacher endpoint must verify the teacher owns the course (`author` email or `instructorId`). Never return another teacher's students or platform-wide revenue.

**Dependencies:** Phase 0 + Phase 1 (progress, quizzes build on A6 tables)

**Acceptance criteria:**
- Teacher cannot access another teacher's course data (403)
- Student progress visible only for enrolled-in-teacher-course students
- Quiz auto-grading correct; grade stored
- Scheduled lessons invisible before publish time to non-staff

**Testing requirements:** Authorization tests (teacher cross-course access), assignment/quiz grading accuracy, scheduled publishing gating.

**Estimated complexity:** High (assignments and quizzes are substantial)

---

## Phase 3 — Administrator Experience

**Objectives:** Give administrators operational control, auditability, and reporting. Prioritize usability and business terminology.

**Features (P2/P3 mix):**
1. **Audit logging viewer** (`C2`, foundation in Phase 0)
2. **Advanced platform analytics** (`C1`) — time-series enrollments, revenue accuracy, completion, churn
3. **Payment transaction management** (`C3`) — transaction references, receipts, outstanding report, reconciliation
4. **Student profile management** (`C4`)
5. **Teacher performance analytics** (`C5`)
6. **Granular staff permissions** (`C6`)
7. **Centralized notification management + broadcast** (`C7`)
8. **Course scheduling** (admin view of scheduled lessons)
9. **Exportable reports** (`C8`) — CSV exports
10. **Subscription expiration management** (`C9`) — `expiresAt`, expiry report
11. **Refund request management** (`C10`)
12. **Platform health monitoring** — uptime, error rates, failed uploads (extend `/health`)

**Technical requirements:**
- Columns: `subscriptions.expiresAt` (Phase 0), payment transaction references
- New tables: `refund_requests`, `payment_transactions` (or extend `subscriptions.payments`)
- Admin-scoped reporting endpoints

**Database changes:** `refund_requests`, `payment_transactions`, possibly `expiresAt` (Phase 0)

**API changes:**
- `GET /api/admin/analytics` (time-series)
- `GET /api/admin/payments`, `/outstanding`, `/:id/receipt`
- `GET /api/admin/users/:id/profile`
- `GET /api/admin/teachers/:id/performance`
- `GET/PUT /api/admin/staff/:id/permissions`
- `POST /api/admin/notifications/broadcast`
- `GET /api/admin/export/:resource`
- `GET /api/admin/subscriptions/expiring`
- `POST /api/refund-requests`, `GET /api/admin/refund-requests`, `PUT .../decide`

**Frontend changes:** Admin dashboard additions: audit log viewer, payment reconciliation, reports, refund queue, expiration report, health monitor.

**Security considerations:** Admin-only endpoints; audit logs append-only; receipts contain payment data — limit to staff.

**Dependencies:** Phase 0 (audit logging foundation, expiresAt)

**Acceptance criteria:**
- Audit log shows who approved which payment and when
- Receipt PDF downloadable for approved payments
- Export produces valid CSV
- Refund request lifecycle: request → admin decision → recorded

**Testing requirements:** Admin authorization tests, export validity, receipt generation, refund state machine.

**Estimated complexity:** Medium–High (reporting surface is broad)

---

## Phase 4 — Complete LMS Capabilities

**Objectives:** Add completion credentials, structured curricula, and engagement features that round out the LMS.

**Features (P2):**
1. **Course completion certificates** (`A7`) — PDF certificate on full completion; public verification.
2. **Course learning paths** (`A5`) — ordered course sequences with progress rollup.
3. **Course Q&A full rollout** (if not in Phase 1)
4. **Enrollment status & expiry communication** — notify learners before subscription expires.

**Database changes:** `certificates`, `learning_paths`, `learning_path_courses`

**API changes:** `GET/POST /api/certificates`, `GET /api/certificates/:code` (public verify), `GET /api/learning-paths`

**Frontend changes:** Certificate download button, verification page, paths catalog/detail.

**Security considerations:** Verification codes unguessable; certificate issuance requires full completion verified server-side.

**Dependencies:** Phase 1 (progress), Phase 2 (quizzes for optional pass requirement)

**Estimated complexity:** Medium

---

## Phase 5 — Advanced Platform

**Objectives:** Evaluate AI and live capabilities. These require separate approval and Cloudflare Workers AI configuration.

**Features (P3):**
1. **AI learning assistant** — Workers AI chat over course content
2. **AI lesson summarization** — auto summary on lesson creation
3. **AI-generated practice questions** — AI creates quiz questions from lesson text
4. **Advanced student analytics** — predictive/ML-based insights
5. **Intelligent course recommendations** — beyond rule-based
6. **Live classes** — WebRTC/streaming + attendance
7. **Attendance tracking** — per-session attendance records

**Architecture requirements:** Cloudflare `AI` binding, RAG pipeline, possibly Durable Objects for live-class coordination, WebRTC or streaming vendor.

**Estimated complexity:** High (each item is its own project)

**Decision gate:** Requires separate proposal and approval before implementation.

---

## Cross-Cutting: UI/UX & Quality (all phases)

Applied continuously, not a separate phase:

- **Design system:** Consistent components, spacing, typography (preserve existing brand colors `#00CBB8`, `#5B72EE`)
- **Empty states:** Consistent empty/loading/error UI across all pages
- **Accessibility:** Focus visible, contrast, semantic HTML, ARIA labels, reduced motion
- **Mobile responsiveness:** Route-by-route QA on phone/tablet/desktop
- **Performance:** Pagination for lists, image optimization, Core Web Vitals monitoring
- **SEO:** Meta tags, canonical URLs, sitemap (public routes only; admin/teacher not indexed)
- **Error handling:** Standardized error UI, retry actions, no silent failures

---

## Phase Summary Table

| Phase | Focus | Priority | Complexity | Key Dependencies |
|-------|-------|----------|------------|------------------|
| 0 | Stabilization & security | P0 | High | None |
| 1 | Learner experience | P1 | Medium–High | Phase 0 |
| 2 | Teacher experience | P2 | High | Phase 0 + 1 |
| 3 | Administrator experience | P2/P3 | Medium–High | Phase 0 |
| 4 | Complete LMS (certificates, paths) | P2 | Medium | Phase 1 + 2 |
| 5 | Advanced (AI, live classes) | P3 | High | Separate approval |

---

## Recommended Implementation Order

**Phase 0 first.** Rationale: the platform has real security gaps (access token in localStorage, unauthenticated R2 media access, weak rate limiting, no audit logging) that become more expensive to fix once more features and data depend on them. Stabilizing first protects existing users and data, and provides the audit-logging and data-integrity foundation that Phases 1–4 rely on. After Phase 0, Phase 1 delivers the highest learner-facing value with moderate complexity.

**Do not start Phase 5** (AI/live classes) until Cloudflare Workers AI is configured and a separate business case is approved.

---

## Acceptance Criteria (per phase)

Each phase is complete when:
1. All planned APIs have role-based authorization tests
2. Frontend changes are responsive and accessible (manual QA checklist)
3. Lint passes (`npm run lint`) and build succeeds (`npm run build`)
4. Local D1 migrations apply cleanly (`npm run db:migrate:local`)
5. No regression in existing flows (catalog, checkout, payment review, lesson gating)

**Wait for explicit approval before beginning implementation of any phase.**
