# K-Hub Technical Architecture Plan

**Date:** November 2026
**Constraint:** Cloudflare-only stack (Workers + D1 + R2). No Express, MongoDB, Prisma, PostgreSQL, or new backend/database technology. No new frontend framework. Preserve existing JWT/session auth.

This plan describes the recommended target architecture for the approved roadmap (Phases 0–4). Phase 5 (AI/live classes) is noted as a future decision gate requiring separate approval.

---

## 1. Frontend Architecture

**Stack (preserved):** React 19, Vite, Tailwind CSS 4, React Router 7.

### 1.1 Current structure
- `src/pages/` — route components (public, learner, teacher, admin)
- `src/components/` — shared UI (Navbar, Footer, Icons, LessonManager, ReviewModal, etc.)
- `src/api/` — 20 API client modules built on `src/api/request.js`
- `src/hooks/` — `useAuth.jsx`, `use-mobile.tsx`, `use-toast.tsx`, `useLiveReviews.js`
- `src/utils/` — auth, learnerProgress, courseDetails, coursePricing (+ tests)
- `src/config.js` — API base URL resolution (`VITE_API_URL`, Workers.dev origin)

### 1.2 Recommended target structure

Add domain-focused directories without restructuring existing code:

```
src/
  api/            (existing, keep; add new client modules per feature)
  components/
    common/       (existing shared)
    learner/      (new: CoursePlayer, BookmarkToggle, LessonNotes, NotificationBell)
    teacher/      (new: Analytics, StudentRoster, AssignmentBuilder, QuizBuilder)
    admin/        (new: AuditLog, PaymentReconciliation, ExportReport)
    ui/           (new: design-system primitives — buttons, dialogs, empty states)
  features/       (new: feature-scooped folders — progress, bookmarks, notes, qna, certificates)
  hooks/          (existing; add useProgress, useBookmarks, useNotifications)
  pages/          (existing; add paths, certificates, qna, wishlist)
  utils/          (existing; add validation helpers)
```

### 1.3 Architecture decisions

| Decision | Recommendation | Reason |
|----------|---------------|--------|
| State management | Continue with React state + `useAuth` context; add `useProgress`, `useBookmarks`, etc. hooks | Avoids introducing Redux/Zustand; keeps surface small |
| Data fetching | Keep `fetchWithTimeout` + 401 refresh interceptor in `request.js`; add optimistic updates for bookmarks/notes | Existing pattern works; don't introduce React Query/TanStack unless needed |
| Forms | Uncontrolled or controlled React forms with client validation | Keep simple; no Formik/React Hook Form unless form complexity grows |
| Routing | React Router 7 (existing) | Preserved |
| Styling | Tailwind 4 (existing); extract shared component library under `components/ui/` | Preserves brand; avoids styled-components duplication |
| i18n | Not recommended now | No business requirement; large effort |
| PWA / offline | Not recommended now | Moderate effort, unproven demand |

### 1.4 Security boundaries on the frontend
- Access token: move out of `localStorage` (see Phase 0). If kept in localStorage, treat as XSS-exposed; keep TTL short (15m).
- Never store refresh token in localStorage (already HttpOnly cookie — good).
- No secrets in frontend code; `VITE_API_URL` only.

---

## 2. Cloudflare Worker Architecture

**Stack (preserved):** Single Cloudflare Worker (`worker/index.js`) + D1 (`KHUB_DB`) + R2 (`KHUB_UPLOADS`).

### 2.1 Current architecture
- One monolithic `worker/index.js` (~2,900 lines) with `handleRequest` router dispatching to `handleApi*` handlers
- Auth: HS256 JWT access (15m) + refresh (7d) token rotation; refresh token in HttpOnly cookie
- Rate limiting: in-memory `Map` per isolate (weakness)
- R2: `/r2/:key` GET returns any object with public cache headers (weakness)
- WebSocket `/ws/reviews`: unauthenticated polling broadcast (weakness)
- Health: `/health`

### 2.2 Recommended target architecture

Keep the single-worker model (it fits D1/R2 bindings and keeps deployment simple) but introduce internal structure:

```
worker/
  index.js          (router only — thin dispatch layer)
  src/
    auth.js         (JWT, refresh, sessions, password reset — extracted)
    db.js           (D1 query helpers, transactions where supported)
    middleware/     (audit logging, rate limiting, auth enrichment)
    routes/
      auth.js       (/auth/*)
      courses.js    (/api/courses, lessons)
      subscriptions.js (/api/subscriptions, payments)
      progress.js   (/api/progress, bookmarks, notes, streaks)
      qna.js        (course questions/answers)
      certificates.js
      uploads.js    (/api/uploads, /r2/*)
      admin.js      (/admin/*, audit logs, analytics, exports)
      notifications.js
      teachers.js
      reviews.js
      settings.js
      categories.js, bundles.js, news.js, blog.js
    lib/
      jwt.js        (sign/verify helpers)
      rateLimit.js  (D1-backed or KV-backed counter)
      r2.js         (signed URLs, access checks)
      validation.js (shared Zod-like or manual validators)
  tests/            (auth.test.js populated, route tests)
  d1-migrations/    (versioned, additive only)
  schema.sql        (canonical)
```

### 2.3 Architecture decisions

| Decision | Recommendation | Reason |
|----------|---------------|--------|
| Worker structure | Modularize `index.js` into route files; keep one Worker deployment | Easier to maintain; no multi-worker complexity |
| Rate limiting | Replace in-memory `Map` with D1-backed counter or Cloudflare KV | Shared across instances; survives deploys |
| R2 access | Add auth check on `/r2/:key` OR issue signed URLs with expiry | Prevents direct URL guessing |
| Background jobs | No Cron Trigger initially; run expiry/cleanup on request or via Worker Cron Trigger if needed | Keep simple; add Cron Trigger for subscription expiry if required |
| WebSocket | Add auth to `/ws/reviews` or replace with SSE/polling endpoint | Current WS lacks auth |
| Transactions | D1 supports `db.batch()`; use for multi-table writes (subscription + audit log) | Data consistency |
| Caching | Use Cache API for public course catalog (short TTL); never cache user-specific data | Improves public-page performance |

### 2.4 Authentication flow (preserved, hardened)
1. Login → issue access JWT (15m) + refresh JWT (7d, HttpOnly cookie, stored in `refresh_sessions`)
2. Requests send access token in `Authorization: Bearer` header; refresh token sent automatically via cookie
3. On 401, client refreshes via `/auth/refresh` (rotation: revoke old, issue new)
4. Logout → revoke refresh session + clear cookie
5. **Phase 0 addition:** track access token JTI in a short-lived store (or rely on short TTL); revoke all access on password change (already revokes refresh sessions)

### 2.5 Authorization model (preserved)
| Role | Scope |
|------|-------|
| visitor | Public courses, lessons (free only), blog, news |
| user (learner) | Own enrollments, progress, bookmarks, notes, reviews, Q&A |
| teacher | Own courses only (author email / instructorId); own lessons, subscribers, announcements |
| sub-admin | Staff actions except user/teacher deletion |
| admin | Platform-wide |

**Constraint:** Teachers must never see platform-wide revenue, other teachers' students, or admin audit data.

---

## 3. D1 Database Considerations

**Canonical schema:** `worker/schema.sql` (18 tables). Migrations: `worker/d1-migrations/` (additive, versioned).

### 3.1 Guiding principles
- Additive migrations only (no `DROP TABLE`, no destructive `ALTER` on production)
- Every new table gets `createdAt` (and `updatedAt` where mutable)
- Soft-delete (`deletedAt`) for user-facing content tables; hard-delete for log/audit tables
- Indexes on every foreign-key-like column used in `WHERE`/`JOIN`
- No new tables without a clear feature; reuse existing tables where possible

### 3.2 New tables by phase

| Phase | Table | Purpose |
|-------|-------|---------|
| 0 | `audit_logs` | Append-only staff action log |
| 0 | (column) `subscriptions.expiresAt` | Subscription expiry |
| 0 | (column) `reviews.verifiedPurchase` | Verified-purchase flag |
| 0 | (index) `refresh_sessions(userId)` | Revocation performance |
| 1 | `lesson_bookmarks` | User bookmarked lessons |
| 1 | `lesson_notes` | User private lesson notes |
| 1 | `recently_viewed` | User course browse history |
| 1 | `wishlists` | User saved courses |
| 1 | `course_questions` | Learner questions on courses |
| 1 | `course_answers` | Staff/teacher answers |
| 1 | `user_streaks` | Learner streak tracking |
| 1 | `notification_preferences` | Per-user notification opts |
| 1 | `user_notification_read` | Per-user read receipts |
| 2 | `assignments` | Teacher-created assignments |
| 2 | `assignment_submissions` | Learner submissions |
| 2 | `quizzes`, `quiz_questions`, `quiz_options` | Quiz authoring |
| 2 | `quiz_attempts`, `quiz_answers` | Learner attempts |
| 2 | `course_announcements` | Teacher-to-student messages |
| 2 | `teaching_events` | Teacher calendar |
| 2 | (column) `lessons.schedulePublishAt` | Scheduled publishing |
| 2 | (column) `reviews.teacherResponse` | Teacher review replies |
| 4 | `certificates` | Completion certificates |
| 4 | `learning_paths`, `learning_path_courses` | Curricula |
| 3 | `refund_requests` | Refund flow |
| 3 | `payment_transactions` | Transaction references |

### 3.3 Indexes to add
- `refresh_sessions(userId)`
- `subscriptions(courseId, userEmail)` compound
- `lesson_progress(userId)` (compound `(userId, courseId)` exists; add standalone)
- `audit_logs(actorId, createdAt)`, `audit_logs(resourceType, resourceId)`
- All new tables: indexes on user-scoped lookup columns

### 3.4 Migration strategy
- Each feature = one migration file in `worker/d1-migrations/`
- Naming: `NNNN_description.sql` (continue from `0004`)
- Local-first: test migrations with `npm run db:migrate:local` against `khub-local`
- Production: apply only with explicit authorization via GitHub Actions Worker deployment

---

## 4. R2 Storage Considerations

**Bucket:** `khubvideos` (production), `khub-local-uploads` (local). Binding: `KHUB_UPLOADS`.

### 4.1 Current usage
- Course cover images, PDF lesson materials, payment-proof screenshots, payment QR images
- URLs stored as `/r2/<key>` in `uploads.url` and lesson `videoUrl`/`pdfUrl`
- `/r2/:key` GET endpoint returns objects publicly with `Cache-Control: public, max-age=31536000, immutable`

### 4.2 Recommended changes
| Issue | Recommendation |
|-------|---------------|
| Unauthenticated R2 access | Add authorization check on `/r2/:key` (verify enrollment/staff) OR serve media through a proxied `/api/media/:key` endpoint |
| Signed URLs | For time-limited video access, generate signed URLs (short expiry) on lesson fetch |
| File size limits | Enforce server-side (e.g., 100MB PDF, 500MB video) — D1 can't enforce; Worker checks `bytes.byteLength` |
| MIME validation | Validate `contentType` and extension server-side; don't trust client header |
| Payment proof privacy | Store proofs in a restricted prefix; accessible only to staff via API, not direct R2 URL |
| Retention | Define retention policy for payment proofs (e.g., 7 years) — store `uploadedAt` and purge expired |
| Image optimization | Resize/compress course covers on upload (Worker can't resize natively; recommend client-side or a Workers AI/image binding) |

---

## 5. Authentication & Authorization

**Preserved:** JWT HS256, access (15m) + refresh (7d) rotation, refresh token HttpOnly cookie, `SameSite=None; Secure`.

### 5.1 Phase 0 hardening
1. **Access token:** stop persisting in `localStorage`; keep in memory (React state) or move to HttpOnly cookie. If localStorage retained, accept XSS risk and minimize TTL.
2. **Access token revocation:** store JTI (JWT ID) with short TTL in D1 or rely on 15m expiry; revoke on logout/password change.
3. **CSRF:** refresh token is `SameSite=None` — add `Origin`/`Referer` check on state-changing endpoints (already has origin-based CORS).
4. **Session fixation:** rotate refresh token on every refresh (already done).
5. **Rate limiting:** move from in-memory `Map` to shared counter.

### 5.2 Resource-level authorization (existing, preserve)
- Courses: `author` email match for teachers; `instructorId` FK-ish
- Lessons: teacher can only manage lessons on own courses
- Subscriptions: user sees own; staff see all; teacher sees own-course subscriptions
- Progress/Q&A/notes/bookmarks: user-scoped by JWT `sub`

---

## 6. API Design

### 6.1 Conventions (existing, preserve)
- Base: `<API_BASE>/api` and `<API_BASE>/auth`
- JSON bodies, `credentials: 'include'`, `Authorization: Bearer` header
- Errors: `{ message: string }` with appropriate HTTP status
- Pagination: not currently implemented; add `?limit=`/`?offset=` for list endpoints as catalog grows
- Timestamps: ISO 8601 strings

### 6.2 New endpoint patterns (by phase)
See `DATABASE_API_CHANGE_PLAN.md` for full details. General pattern:
```
GET    /api/<resource>              list (filtered by auth scope)
GET    /api/<resource>/:id          detail
POST   /api/<resource>              create
PUT    /api/<resource>/:id          update
DELETE /api/<resource>/:id          delete (or soft-delete)
```

### 6.3 Endpoints to avoid duplicating
Do NOT create:
- A second payment system (keep manual QR)
- A second auth system (keep existing JWT)
- A second database (keep D1)
- Duplicate course/lesson tables

---

## 7. Notifications

### 7.1 Current
- `notifications` table: `type`, `fromEmail`, `toEmail`, `toRole`, `message`, `handled`, timestamps
- `/api/notifications` — staff see all; users see own/to-role
- `/api/support` — support requests
- No email delivery (EMAIL binding unconfigured)
- No per-user read state, no preferences

### 7.2 Target state
- Add `notification_preferences` (emailEnabled, pushEnabled, category opts)
- Add `user_notification_read` (per-user read receipts)
- Broadcast endpoint for admin announcements
- Email delivery when `EMAIL` binding configured; otherwise in-app only
- Notification types: `payment_approved`, `payment_rejected`, `installment_due`, `subscription_expiring`, `teacher_reply`, `course_announcement`, `support_reply`

---

## 8. Background Processing

Cloudflare Workers has no long-running background process. Options:
- **Cron Trigger** (`wrangler.toml` `[triggers] cron = [...]`) — for subscription expiry checks, payment reminders, cleanup
- **On-request processing** — sufficient for most features (expiry checked on access)
- **Queue** (Cloudflare Queues) — if email delivery volume grows; not needed initially

Recommendation: start with on-request + Cron Trigger for daily expiry/reminder jobs only if needed.

---

## 9. Deployment & Infrastructure (preserved)

| Item | Configuration |
|------|--------------|
| Frontend | Cloudflare Pages, `dist/`, project `khub`, branch `K-Hub-2.0-mobile-view` |
| API | Cloudflare Worker, `wrangler.toml`, `compatibility_date 2026-08-09` |
| D1 | Database `khub` (`31607932-...`), migrations `worker/d1-migrations` |
| R2 | Bucket `khubvideos` |
| Secrets | `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CF_API_TOKEN` (repo secrets) |
| Email | `EMAIL` binding + `PASSWORD_RESET_FROM` — NOT configured (password reset returns 503) |
| Local | `wrangler dev --env local --local --port 8787`, D1 `khub-local` |

**Do not deploy the local Wrangler environment to production.** Do not apply migrations to production without explicit authorization.
