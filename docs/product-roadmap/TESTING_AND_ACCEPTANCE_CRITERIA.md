# K-Hub Testing & Acceptance Criteria

**Date:** November 2026
**Scope:** All roadmap phases (0–4). Testing performed against local D1 (`khub-local`) and local Worker (`wrangler dev --local`). Production is never touched during testing.

---

## 1. Test Strategy

| Level | Tool | Location | Purpose |
|-------|------|----------|---------|
| Unit | Node `--test` | `worker/tests/`, `src/utils/*.test.js` | Auth helpers, validators, price calculations, progress logic |
| Integration | Node `--test` against local Worker + D1 | `worker/tests/` (extend) | API endpoints, auth flows, role authorization, payment lifecycle |
| Frontend component | To be added (Vitest/React Testing Library) | `src/` | Components: player, bookmarks, notes, dashboards |
| E2E | To be added (Playwright) | — | Full learner/teacher/admin journeys |
| Security | Manual + automated scans | — | Auth bypass, R2 access, rate limits, input validation |
| Performance | Manual / Lighthouse | — | Page load, API response times, Core Web Vitals |
| Regression | All of the above | — | Before each release |

**Existing test files:**
- `worker/tests/auth.test.js` — currently **0 lines** (must be populated in Phase 0)
- `worker/tests/course-metadata.test.js` — exists
- `src/utils/courseDetails.test.js`, `coursePricing.test.js`, `learnerProgress.test.js` — exist

**Commands (existing):**
- `npm run lint` — ESLint
- `npm run build` — Vite production build
- `npm run db:migrate:local` — apply migrations to local D1
- `npm run db:setup:local` — full local setup + seed
- `node --test worker/tests/auth.test.js` — run Worker auth tests
- `npm run dev:api` + `npm run dev` — local dev

**No `npm test` script is defined.** Consider adding one in Phase 0.

---

## 2. Phase 0 — Stabilization: Acceptance Criteria & Tests

### 2.1 Access token hardening
**Criteria:**
- Access token not readable via `document.cookie` (HttpOnly) or exfiltratable through XSS more than the current 15-minute window.
- Logout clears client-side access token and revokes refresh session.
- Password change revokes all refresh sessions (already implemented — verify with test).

**Tests:**
- Unit: `src/utils/auth.js` token storage functions
- Integration: login → validate → logout → validate returns 401
- Integration: change password → old refresh token rejected

### 2.2 R2 media access control
**Criteria:**
- `GET /r2/:key` for a lesson video returns 401/403 for a non-enrolled user.
- `GET /r2/:key` returns 200 for enrolled user or staff.
- Public course covers remain accessible (if kept public).

**Tests:**
- Integration: enroll user → fetch lesson R2 key → 200
- Integration: non-enrolled user → same key → 401/403
- Integration: staff → any key → 200

### 2.3 Rate limiting hardening
**Criteria:**
- Auth endpoints return 429 after exceeding configured limit.
- Rate limit persists across requests (local D1/KV-backed if implemented).

**Tests:**
- Integration: hit `/auth/login` N+1 times → 429

### 2.4 File upload validation
**Criteria:**
- Upload over size limit → 413/400.
- Disallowed MIME type → 400.
- Valid upload → 201 with R2 URL.

**Tests:**
- Integration: oversized file → 413
- Integration: `.exe` file → 400
- Integration: valid PDF → 201

### 2.5 Password recovery email
**Criteria:**
- When `EMAIL` binding configured: reset email sends; token valid 1 hour; one-time use.
- When unconfigured: endpoint returns 503 with clear message (no crash).

**Tests:**
- Integration: request reset for existing email → generic success message (no enumeration)
- Integration: confirm with valid token → password changes; refresh sessions revoked
- Integration: confirm with expired token → 400

### 2.6 Refresh session cleanup + index
**Criteria:**
- `refresh_sessions(userId)` index exists; revocation of all user sessions performs index lookup.
- Expired sessions cleaned up.

**Tests:**
- Integration: query plan uses index (EXPLAIN QUERY PLAN)

### 2.7 Audit logging
**Criteria:**
- Mutating staff action (approve payment, delete course, delete user) creates an `audit_logs` row with actor, action, resource, timestamp.
- Audit log is append-only (no update/delete via API).

**Tests:**
- Integration: approve subscription → audit row present
- Integration: attempt to DELETE audit log → 403/404

### 2.8 Auth test coverage
**Criteria:**
- `worker/tests/auth.test.js` populated (currently empty) with login, refresh, validate, rate-limit, register tests.
- All pass against local D1.

**Tests:** Unit + integration in `worker/tests/auth.test.js`.

### 2.9 Subscription data consistency
**Criteria:**
- No duplicate active subscriptions for same `(userEmail, courseId)` (application-level guard).
- `expiresAt` stored; expired subscriptions treated as inactive on access check.

**Tests:**
- Integration: create two subscriptions same course → second handled gracefully
- Integration: expired `expiresAt` → access level `free`

### 2.10 Review purchase verification
**Criteria:**
- `verifiedPurchase = 1` only when user has active/completed subscription for course.
- Non-enrolled user review has `verifiedPurchase = 0`.

**Tests:**
- Integration: enrolled user creates review → `verifiedPurchase = 1`
- Integration: non-enrolled user creates review → `verifiedPurchase = 0`

### Phase 0 acceptance (gate to Phase 1)
- `npm run lint` passes
- `npm run build` passes
- `npm run db:migrate:local` applies cleanly
- All Worker tests pass
- Manual QA: login, checkout, payment approval, lesson gating all work

---

## 3. Phase 1 — Learner Experience: Acceptance Criteria & Tests

### 3.1 Video playback position bookmarking
**Criteria:**
- Video position saved on pause/seek/close and restored on reopen.
- Works across devices (same user, different browser).

**Tests:**
- Integration: `PATCH /api/progress` with `positionSeconds` → `GET /api/progress` returns it
- Frontend: player resumes at saved position (mock video)

### 3.2 Lesson bookmarks
**Criteria:**
- User can bookmark/unbookmark a lesson; bookmarked list appears in dashboard.
- Another user cannot see the bookmarks.

**Tests:**
- Integration: `POST /api/bookmarks` → `GET /api/bookmarks` lists it
- Integration: user B requests user A's bookmarks → empty/403

### 3.3 Private lesson notes
**Criteria:**
- Notes autosave per lesson; retrievable on reopen.
- Notes private to user.

**Tests:** Same pattern as bookmarks, scoped to notes.

### 3.4 Progress synchronization UI
**Criteria:**
- "Last synced" indicator shows; resume-to-next-incomplete works after refresh.

**Tests:** Frontend: `MyCourses.jsx` resume section navigates to next incomplete lesson.

### 3.5 Recently viewed courses
**Criteria:**
- Viewing a course adds it to recently viewed; capped list; shown on Home/dashboard.

**Tests:** Integration: `POST /api/recently-viewed` → list contains course.

### 3.6 Course wishlists
**Criteria:**
- Heart toggle adds/removes course; wishlist page lists them.

**Tests:** Integration: `POST/DELETE /api/wishlist`.

### 3.7 Notification center + preferences
**Criteria:**
- Bell shows unread count; marking read removes count; preferences respected.

**Tests:** Integration: create notification → unread-count > 0 → mark read → 0.

### 3.8 Course Q&A
**Criteria:**
- Learner posts question; teacher answer visible; non-enrolled user cannot see Q&A for paid course; free-course Q&A visible.

**Tests:**
- Integration: learner creates question → teacher creates answer → visible
- Integration: non-enrolled user → 403 for paid course

### 3.9 Learning streaks
**Criteria:**
- Consecutive days with completion increments streak; missed day resets.

**Tests:** Integration: complete lesson day 1 → streak 1; day 2 → streak 2; skip → reset to 0 then 1.

### 3.10 Personalized recommendations
**Criteria:**
- Recommendations exclude already-enrolled courses; reflect user's categories.

**Tests:** Integration: user completes course in category X → recommendations include category X courses not enrolled.

### Phase 1 acceptance (gate to Phase 2)
- All new API endpoints have authorization tests
- Frontend components render on mobile and desktop
- No regression in Phase 0 flows

---

## 4. Phase 2 — Teacher Experience: Acceptance Criteria & Tests

**Critical security constraint:** Every teacher endpoint must verify the teacher owns the course (`author` email or `instructorId`). A teacher must never receive another teacher's students, grades, or platform-wide data.

### 4.1 Teacher analytics
**Criteria:**
- Stats reflect only teacher's courses.
- 403 if teacher requests another teacher's course analytics.

**Tests:** Integration: teacher A requests teacher B's course analytics → 403.

### 4.2 Student management & progress
**Criteria:**
- Teacher sees own-course students with completion %.
- Teacher cannot see students of other courses.

**Tests:** Integration: cross-course student request → 403 or empty.

### 4.3 Assignments + grading
**Criteria:**
- Teacher creates assignment for own course; learner submits; teacher grades; learner sees grade.
- Learner cannot grade; teacher cannot grade another teacher's assignment.

**Tests:** Integration: full submit → grade → view cycle; authorization boundaries.

### 4.4 Quizzes
**Criteria:**
- Teacher creates quiz with questions; learner attempts; auto-grade correct; passing score enforced.

**Tests:** Integration: attempt with known answers → score matches expectation.

### 4.5 Performance reports
**Criteria:**
- Report JSON contains students, completion, quiz grades; exportable to CSV.

**Tests:** Integration: report shape correct for owned course only.

### 4.6 Course announcements
**Criteria:**
- Teacher posts announcement; enrolled students see it; non-enrolled don't.

**Tests:** Integration: create announcement → enrolled student GET sees it; non-enrolled → 403.

### 4.7 Scheduled lesson publishing
**Criteria:**
- Lesson with future `schedulePublishAt` is locked for non-staff until time arrives.

**Tests:** Integration: future lesson → locked for learner; visible to staff.

### 4.8 Teaching calendar
**Criteria:**
- Teacher creates/reads own events only.

**Tests:** Integration: cross-teacher event → 403.

### 4.9 Course feedback (teacher responses)
**Criteria:**
- Teacher responds to review on own course; response visible.

**Tests:** Integration: teacher response stored and returned.

### Phase 2 acceptance (gate to Phase 3)
- Authorization tests pass for all teacher endpoints (cross-teacher = 403)
- Quiz auto-grading accurate
- Assignment grade persisted

---

## 5. Phase 3 — Administrator Experience: Acceptance Criteria & Tests

### 5.1 Audit logging viewer
**Criteria:**
- Admin sees chronological log with actor, action, resource, timestamp.
- Sub-admin sees log but cannot delete entries.

**Tests:** Integration: staff action → appears in log within seconds.

### 5.2 Advanced analytics
**Criteria:**
- Time-series data matches underlying D1 counts (spot-check).
- Revenue excludes rejected/pending payments.

**Tests:** Integration: analytics numbers reconcile with direct D1 queries.

### 5.3 Payment transaction management
**Criteria:**
- Transaction reference unique; receipt downloadable; outstanding report lists pending only.

**Tests:** Integration: approve payment → receipt generated; outstanding report excludes approved.

### 5.4 Student profile management
**Criteria:**
- Admin views aggregate student profile (enrollments, progress, support history).

**Tests:** Integration: profile endpoint returns complete aggregate.

### 5.5 Teacher performance analytics
**Criteria:**
- Per-teacher metrics accurate for that teacher's courses only.

**Tests:** Integration: cross-teacher metrics not returned.

### 5.6 Granular staff permissions
**Criteria:**
- Sub-admin with restricted permission cannot perform disallowed action.

**Tests:** Integration: sub-admin attempts user delete → 403.

### 5.7 Centralized notification broadcast
**Criteria:**
- Admin broadcast creates notifications for target users/roles.

**Tests:** Integration: broadcast to all users → each user's notification list includes it.

### 5.8 Exportable reports
**Criteria:**
- CSV export valid and downloadable for subscriptions, progress, users.

**Tests:** Integration: export endpoint returns `text/csv` with correct rows.

### 5.9 Subscription expiration management
**Criteria:**
- Expired subscriptions treated as inactive; expiring-soon report accurate.

**Tests:** Integration: past-`expiresAt` → access level `free`.

### 5.10 Refund request management
**Criteria:**
- Learner requests refund; staff approve/reject; decision recorded with note and timestamp.

**Tests:** Integration: full refund lifecycle.

### Phase 3 acceptance (gate to Phase 4)
- Audit log complete for all staff mutations
- Exports produce valid CSV
- Refund state machine correct

---

## 6. Phase 4 — Complete LMS: Acceptance Criteria & Tests

### 6.1 Certificates
**Criteria:**
- Certificate issued only when all lessons completed (+ quiz pass if required).
- Public verification by code returns course, learner, date (no email/PII).
- No duplicate certificate for same user+course.

**Tests:** Integration: incomplete course → no certificate; complete → issued; verify by code works.

### 6.2 Learning paths
**Criteria:**
- Path contains ordered courses; progress rollup accurate.

**Tests:** Integration: path detail returns courses in order; rollup matches `lesson_progress`.

### Phase 4 acceptance (gate to Phase 5 decision)
- Certificate issuance gated on verified completion
- Public verification endpoint does not leak PII

---

## 7. Security Test Requirements (all phases)

| Test | Method | Pass condition |
|------|--------|----------------|
| Auth bypass | Call API without token | 401 |
| Token tampering | Modify JWT payload/signature | 401 |
| Privilege escalation | Learner calls admin endpoint | 403 |
| Teacher cross-course access | Teacher A accesses Teacher B's data | 403 |
| R2 direct access | Non-enrolled user fetches media key | 401/403 |
| Rate limiting | Brute-force login endpoint | 429 after N |
| Upload abuse | Oversized / disallowed file | 400/413 |
| SQL injection | Malicious input in query params | No error; parameterized |
| XSS | Reflected/stored script in review/comment | Stored safely; rendered escaped |
| IDOR | Guess another user's subscription ID | 403 |
| Password reset enumeration | Reset for non-existent email | Generic message (no reveal) |

**Do not log passwords, tokens, or payment-sensitive data.**

---

## 8. Performance Test Requirements

| Metric | Target | How measured |
|--------|--------|--------------|
| Catalog page load | < 3s (3G sim) | Lighthouse / dev tools |
| Course detail load | < 2s | Lighthouse |
| API list response | < 500ms (local D1) | Worker timing |
| Login | < 1s | Dev tools |
| Mobile LCP | < 2.5s | Lighthouse mobile |

**Performance risks to test:** `listCourses` correlated subquery (lessonCount), `listPopularCourses` review join, large catalog without pagination.

---

## 9. Accessibility Test Requirements (all phases)

- Keyboard navigation: all interactive elements reachable via Tab
- Visible focus indicators
- Semantic HTML (headings, buttons, links, landmarks)
- Form labels associated with inputs
- Color contrast meets WCAG AA (normal text 4.5:1)
- ARIA labels on custom controls (modals, tabs, player)
- Reduced-motion preference respected
- Screen-reader announcement of loading/error states

**Test method:** Manual audit per route + automated axe/Lighthouse accessibility scan.

---

## 10. Regression Test Suite (run before every release)

1. Public: home, catalog (filters, search, sort), course detail, blog, bundle
2. Learner: signup/login, checkout, payment proof upload, My Courses, lesson player (mark complete, resume), progress, reviews
3. Teacher: lesson manager, subscriber view, meeting replies
4. Admin: course CRUD, subscription approve/reject, user management, news, settings
5. Auth: refresh, logout, password change, rate limit
6. D1: migrations apply cleanly on fresh local DB

**Automation target:** Port critical flows to Playwright E2E in Phase 0/1.

---

## 11. Local Test Data Hygiene

- Local D1 (`khub-local`) is synthetic and isolated; never sync to production.
- `seed.local.sql` inserts idempotent demo records; safe to rerun.
- Test credentials in `.local-test-credentials.json` (gitignored) — never commit.
- Each test should create its own data and clean up, or rely on transaction rollback where D1 supports it.

---

## 12. Release Readiness Checklist

Before implementing any phase:
- [ ] Lint passes (`npm run lint`)
- [ ] Build passes (`npm run build`)
- [ ] Migrations apply cleanly (`npm run db:migrate:local`)
- [ ] New/updated Worker tests pass (`node --test worker/tests/`)
- [ ] Authorization tests cover all new endpoints (role matrix tested)
- [ ] Security test checklist passed for new surface area
- [ ] Manual QA on mobile + desktop for affected routes
- [ ] No regression in catalog, checkout, payment review, lesson gating

**Wait for explicit approval before beginning implementation of any phase.**
