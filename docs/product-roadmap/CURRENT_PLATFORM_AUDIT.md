# K-Hub Current Platform Audit

**Date:** November 2026
**Scope:** Repository at `khub/` — Cloudflare Pages frontend + Cloudflare Worker API + D1 database + R2 storage.
**Purpose:** Document the actual existing implementation so the product roadmap is grounded in reality, not assumptions.

---

## 1. Executive Summary

K-Hub is a functioning React 19 single-page learning platform with a Cloudflare Worker API backed by D1 and R2. Core learner, teacher, and administrator flows are implemented: public course catalog, course detail, manual QR-payment enrollment with admin approval, installment (half-plan) access, lesson gating, completion progress, reviews, notifications/support, and staff dashboards.

The platform is **not** a from-scratch rewrite candidate. It has a solid foundation but clear gaps against a modern LMS: no video-position bookmarking, no lesson bookmarks or notes, no quizzes/certificates, no course Q&A, no teacher analytics beyond basics, no global search, no notification preferences, no audit logging, and access tokens stored in localStorage (XSS exposure).

---

## 2. Technology Stack (verified)

| Layer | Technology | Location |
|-------|-----------|----------|
| Frontend | React 19, Vite (rolldown-vite), Tailwind CSS 4, React Router 7 | `src/`, `vite.config.js`, `tailwind.config.js` |
| API | Cloudflare Worker (single file) | `worker/index.js` |
| Database | Cloudflare D1 | `worker/schema.sql`, `worker/d1-migrations/` |
| Storage | Cloudflare R2 | `worker/index.js` (`KHUB_UPLOADS`), `wrangler.toml` |
| Auth | JWT (HS256) access + refresh tokens, refresh-token rotation, cookies for refresh | `worker/index.js`, `src/hooks/useAuth.jsx`, `src/utils/auth.js` |
| Styling | Tailwind 4 + inline `styled-components` (legacy) | `src/index.css`, `src/lightswind.css`, package.json |
| Tests | Native Node `--test` (no `npm test` script) | `worker/tests/auth.test.js`, `worker/tests/course-metadata.test.js`, `src/utils/*.test.js` |
| Lint | ESLint 9 | `eslint.config.js` |
| Deploy | GitHub Actions → Cloudflare Pages + Wrangler deploy | `.github/` |

Notes from `wrangler.toml`:
- `compatibility_date = "2026-08-09"`
- D1 binding `KHUB_DB`, database `khub`, migrations dir `worker/d1-migrations`
- R2 binding `KHUB_UPLOADS`, bucket `khubvideos`
- JWT expiry 15m, refresh 7d, bcrypt 12 rounds, cookies Secure/SameSite=None
- `LEGACY_BACKEND_URL` is empty (no legacy proxy active)
- `server/` contains a legacy Express/MongoDB backend — NOT the production API (confirmed in README.md)

---

## 3. Database Schema (canonical, `worker/schema.sql`)

Tables (18 total):

| Table | Purpose | Notes |
|-------|---------|-------|
| `users` | Accounts, roles (`user`/`teacher`/`admin`/`subadmin`), status, verification | Soft-delete via `deletedAt` |
| `refresh_sessions` | Revocable refresh sessions with `tokenHash`, `expiresAt`, `revokedAt`, `ipAddress`, `userAgent` | No index on `userId` |
| `password_reset_tokens` | One-time password reset | 1-hour expiry |
| `email_verification_tokens` | Email verification | 24-hour expiry |
| `courses` | Course catalog; `categoryId`, `instructorId`, `published`, `contentComingSoon`, metadata fields | `published` defaults to 1 |
| `lessons` | Lessons with `videoUrl`, `pdfKey/Url`, `orderIndex`, `isFree` | Soft-delete; legacy course-id resolution |
| `subscriptions` | Enrollment + payment plan (`full`/`half`) + `payments` JSON array | `active` flag + payment statuses |
| `lesson_progress` | Per-user lesson completion (`completedAt` timestamp) | `UNIQUE(userId, lessonId)` — completion only, no position |
| `reviews` | Course ratings/comments | Soft-delete; no verified-purchase flag |
| `categories` / `bundles` / `news` / `blog` | Catalog organization, bundles, announcements, articles | Soft-delete on news only |
| `teachers` | Teacher records with `permitted` flag | Separate from `users.role='teacher'` |
| `notifications` | Support/teacher-application messages | `handled` flag; no read state per user |
| `uploads` | Uploaded file metadata + R2 URL | `filename` unique |
| `settings` / `system_settings` | Platform config (membership plans, FAQs, payment QR) | Dual-write fallback |
| `legacy_courses` | Retained legacy course import source | Historical |

Indexes (5):
- `idx_subscriptions_user`, `idx_subscriptions_course`
- `idx_lessons_course`
- `idx_reviews_course`
- `idx_progress_user_course`
- Plus `idx_courses_published_created`, `idx_courses_instructor` from migration 0003

Missing indexes (observed):
- No index on `refresh_sessions(userId)` — used by `revokeUserRefreshSessions`
- No index on `subscriptions(courseId, userEmail)` compound — used for access checks
- No index on `lesson_progress(userId)` alone (compound only)
- No index on `courses(author)` — teacher course filtering scans

---

## 4. Implemented Features (by area)

### 4.1 Public site
- **Home** (`src/pages/Home.jsx`) — landing page
- **Course catalog** (`src/pages/Course.jsx`) — search, category/level/price filters, sorting, featured carousel
- **Course detail** (`src/pages/CourseDetail.jsx`) — curriculum, free previews, pricing with 5% tax, decision sections (outcomes/prerequisites/etc.), recommended courses
- **Bundles** (`src/pages/Bundle.jsx`)
- **Blog** (`src/pages/Blog.jsx`, `BlogArticle.jsx`)
- **Help/Support** (`src/pages/Help.jsx`, `Support.jsx`)
- **Teacher application** (`src/pages/TeacherApplication.jsx`)
- **NotFound** (`src/pages/NotFound.jsx`)
- **Checkout** (`src/pages/Checkout.jsx`) — QR payment instructions, payment proof upload, installment totals

### 4.2 Account / auth
- Sign up, sign in (`/signup`, `/login`, `/LoginForm`)
- Password recovery request + confirm (API implemented in worker; email sending requires `EMAIL` binding + `PASSWORD_RESET_FROM`, not configured locally → 503)
- Email verification resend/confirm (tokens created but email not sent without EMAIL binding)
- Change password (staff dashboards)
- Session validation + refresh on 401 (`src/api/request.js` interceptor)
- Refresh token rotation (revoke old, issue new on `/auth/refresh`)
- Logout revokes refresh session

### 4.3 Learner experience
- **My Courses** (`src/pages/MyCourses.jsx`) — enrolled courses, status badges, progress ring, resume/continue section, recent completions, installment payment modal
- **Course player** (`src/pages/CourseAccess.jsx`) — lesson list, gating (locked media stripped), video embed (YouTube/Vimeo) or external link, PDF download, mark lesson complete, resume to next incomplete lesson
- **User dashboard** (`src/pages/UserDashboard.jsx`) — courses, reviews, meetings/replies, change password
- Lesson completion tracking (`POST /api/progress`, `lesson_progress` table)
- Course reviews (create/update/delete, rating 1-5)

### 4.4 Teacher experience
- **Teacher portal** (`src/pages/Teacher.jsx`) — my courses, subscribers table, comments (static sample content — NOT live), meeting requests/replies, lesson manager, change password
- **Lesson manager** (`LessonManager` component in Teacher.jsx) — add/delete lessons, video link or PDF upload, free-preview flag
- Teacher course ownership enforced by API (`author` email match or `instructorId`)
- Teachers cannot publish courses (admin-only per worker validation)

### 4.5 Administrator experience
- **Admin dashboard** (`src/pages/admin/AdminDashboard.jsx`) — tabs: analytics, course management, users & subscriptions, reviews, platform settings, content & uploads
- **Analytics** (`SubscriptionAnalytics`, `RevenueChart`) — student/course/subscription counts, estimated revenue, per-course subscription breakdown
- **Subscriptions manager** — approve/reject payment proofs, revoke access
- **System accounts manager** — user CRUD (soft-delete), teacher management
- **Course management** (`AdminCourseManagement`, `CourseVideosManager`) — create/update courses, lessons, media
- **News & announcements** (`NewsSection`)
- **Membership plans** — stored as `settings` key `membership_plans`
- **Payment QR settings** — upload QR image/PDF to R2, stored as setting
- **FAQ manager** — `settings` key `faqs`
- **Bundles manager** — `CourseBundlesManager`
- **Upload manager** — list/delete R2 uploads
- **Admin reviews** (`AdminReviews`) — moderate reviews
- **Support messages** (`/admin/support`, `AdminSupport`)
- **Admin setup** (`/admin-setup`) — admin key protected

### 4.6 API endpoints (worker `index.js`, `handleRequest` router)

Auth: `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/validate`, `/auth/password-reset/request`, `/auth/password-reset/confirm`, `/auth/change-password`, `/auth/email-verification/resend`, `/auth/email-verification/confirm`, `/auth/create-admin`, `/auth/create-subadmin`

API: `/api/courses`, `/api/courses/:id`, `/api/courses/popular`, `/api/courses/:id/ratings`, `/api/courses/:id/lessons|videos`, `/api/lessons`, `/api/lessons/:id`, `/api/stats`, `/api/reviews`, `/api/reviews/:id`, `/api/progress`, `/api/news`, `/api/categories`, `/api/bundles`, `/api/settings`, `/api/support`, `/api/teachers`, `/api/notifications`, `/api/subscriptions`, `/api/subscriptions/:id/pay`, `/api/subscriptions/:id/reject`, `/api/uploads`, `/api/uploads/pdf`, `/r2/:key`

Admin: `/admin/users`, `/admin/teachers`, `/health`, `/ws/reviews` (WebSocket for live reviews)

---

## 5. Partially implemented / static / simulated features

| Area | What exists | Gap |
|------|-----------|-----|
| Teacher comments/feedback | `renderComments()` in `Teacher.jsx` shows hardcoded sample strings | No live course Q&A or comment feed API |
| Email notifications | Token tables + API endpoints exist, but `env.EMAIL` binding not configured → password reset returns 503 | No actual email delivery; no notification preferences |
| Reviews | Full CRUD exists | No verified-purchase enforcement; anyone can review any course |
| Lesson progress | Completion timestamp per lesson | No video playback position; no bookmarks; no notes |
| Certificates | None | Not mentioned anywhere |
| Quizzes/assessments | None | Not mentioned anywhere |
| Global search | Catalog search (title/description) only, client-side after fetch | No cross-resource search |
| Teacher analytics | Counts of courses/subscribers only | No per-student progress, no performance reports |
| Audit logging | None | No admin action log table |
| Payment receipts | None | Payment proofs are screenshots only |
| Subscription expiration | `active` flag + payments, no expiry date | No expiration management |
| Refund management | `refundTerms` course metadata field only | No refund request flow |
| Signed media URLs | R2 `/r2/:key` endpoint returns object with `Cache-Control: public, max-age=31536000, immutable` | No signed/short-lived URLs; lesson video URLs exposed to enrolled users |
| File size validation | PDF upload accepts any size (UI says "Max 100MB" but not enforced server-side) | No explicit server-side file size limit |
| Rate limiting | In-memory `Map` per Worker isolate | Not shared across instances; resets on deploy |
| SEO | `document.title` set on course pages only | No meta descriptions, canonical URLs, sitemap, social tags |
| Accessibility | Some `aria-label`, focus outlines on buttons | No formal audit; color contrast not verified |

---

## 6. Missing functionality (not implemented at all)

- Video playback position bookmarking
- Lesson bookmarks / save for later
- Private lesson notes
- Course quizzes and assessments
- Course completion certificates
- Course-specific Q&A system
- Learning streaks
- Recently viewed courses (beyond completions)
- Course wishlists
- Personalized notifications / notification preferences
- Personalized course recommendations (recommendations on CourseDetail are just the first 4 catalog courses)
- Teacher analytics dashboard (beyond basic counts)
- Individual student progress tracking (teacher sees subscribers but not lesson-level progress)
- Assignment creation/submission/grading
- Course announcements (teacher-to-students)
- Scheduled lesson publishing (draft/published only, no schedule date)
- Teaching calendar
- Advanced platform analytics (admin)
- Granular staff permissions (admin/sub-admin only)
- Exportable reports
- Platform health monitoring (beyond `/health`)
- Subscription expiration management
- Refund request management
- Payment reconciliation
- Automatic payment processing (explicitly NOT wanted — manual QR flow to be preserved)
- Live classes / attendance
- AI learning assistant / summarization / practice questions

---

## 7. Technical weaknesses and security observations

### 7.1 Authentication and authorization

1. **Access token in localStorage** (`src/utils/auth.js`, `TOKEN_KEY = 'khub_token'`). Vulnerable to XSS theft. Refresh token is HttpOnly cookie, but access token is readable by any script. **P0 consideration** for migration to HttpOnly-only or short-lived in-memory storage.
2. **No access-token revocation.** Access tokens are stateless JWTs valid for full 15-minute TTL even after logout/password change (refresh sessions are revoked, but access tokens persist until expiry).
3. **Refresh token in cookie with `SameSite=None; Secure`** — valid cross-site, CSRF protection relies on origin check only. No `CSRF` double-submit token.
4. **Role escalation at registration blocked server-side** (`handleRegister` requires admin for privileged roles) — good.
5. **Teacher course ownership** enforced by `author` email match — good, but `courses.author` is a text email, not a foreign key to `users`/`teachers`. If a teacher's email changes, ownership breaks.
6. **Sub-admin permissions** — sub-admin can do most admin actions except user/teacher deletion (admin-only). No granular permission system.

### 7.2 Media protection

1. **R2 `/r2/:key` endpoint** (`handleR2Get`) returns any object by key with `Cache-Control: public, immutable`. No authentication check on the R2 GET route itself — access control is only at the lesson-gating API layer. A learner who guesses an R2 key can fetch the file directly.
2. **Lesson video URLs** are returned in lesson lists to enrolled users; URLs are direct R2 or external links. No signed URLs, no time-limited access.
3. **No file size limit** on uploads (`/api/uploads`, `/api/uploads/pdf`). UI claims 100MB max for PDFs but server does not enforce.
4. **No file type validation** beyond the PDF endpoint accepting `application/pdf`; generic upload accepts any `contentType` from client header (spoofable).
5. **Payment proof screenshots** stored in R2 with potentially sensitive personal data; no retention policy, no access restriction beyond staff.

### 7.3 API security

1. **Rate limiting uses in-memory `Map`** (`rateLimitStore`) — per-isolate, not shared across Worker instances or deployments; resets on cold start. Not effective DDoS/abuse prevention at scale.
2. **Input validation is present but inconsistent** — course validation is thorough (`validateCourse`), but subscription/payment inputs are lightly validated; notification `message` length capped at 2000 but support `message` embedded as JSON in `notifications.message`.
3. **SQL injection** — all queries use parameterized binds (`db.prepare(...).bind(...)`). No raw string interpolation in SQL observed. Good.
4. **Error handling** — generic `Invalid credentials` messages (good, no user enumeration). Some endpoints return raw stack traces via `console.error` only (not to client). Good.
5. **Sensitive info exposure** — `/api/subscriptions` returns all subscriptions to staff including payment details; `/admin/users` returns all users (sanitized of passwordHash). Reasonable for staff.
6. **No request size limits** — large payloads not bounded.

### 7.4 Database quality

1. **`lesson_progress` has no `position` or `duration` columns** — completion-only model. Cannot support resume-at-position.
2. **`refresh_sessions` lacks index on `userId`** — `revokeUserRefreshSessions` does a full table scan.
3. **`courses.author` is denormalized text** — not a FK to `users` or `teachers`.
4. **`subscriptions.payments` is a JSON array** stored as TEXT — no relational payment table; hard to query payment history, audit approvals, or generate receipts.
5. **No `expiresAt` on subscriptions** — no way to track subscription expiration.
6. **Soft-delete inconsistency** — `subscriptions`, `uploads`, `categories`, `bundles`, `blog`, `settings` have no `deletedAt`; `softDeleteRowById` falls back to hard DELETE for those.
7. **No unique constraint on `(userId, courseId)` in subscriptions** — a user could have multiple subscription rows per course (code takes `ORDER BY createdAt DESC LIMIT 1`).

### 7.5 Performance

1. **`listCourses` runs a correlated subquery for lessonCount per course** — fine for small catalogs, slow for large ones.
2. **`listPopularCourses` joins reviews and groups** — acceptable.
3. **Client fetches full course list on every catalog/details page load** (`fetchCourses()` called repeatedly, including on `khub:courseCreated` window events). No pagination.
4. **No caching layer** — D1 read every request; no KV or Cache API usage observed.
5. **WebSocket `/ws/reviews` polls every 15s** — works but inefficient; no auth check on the WebSocket (only `KHUB_DB` presence check).

### 7.6 Testing

- `worker/tests/auth.test.js` — **0 lines** (empty)
- `worker/tests/course-metadata.test.js` — exists
- `src/utils/courseDetails.test.js`, `coursePricing.test.js`, `learnerProgress.test.js` — exist
- No frontend test setup (Vitest/Playwright absent)
- No `npm test` script; `node --test worker/tests/auth.test.js` runs against an empty file

---

## 8. Implementation locations reference

| Concern | Primary files |
|---------|---------------|
| Worker API | `worker/index.js` (~2,900 lines) |
| Worker auth helpers | `worker/index.js` (`authenticateAccessToken`, `issueTokens`, `verifyJwtToken`, `handleLogin`, `handleRegister`, `handleRefresh`) |
| Canonical schema | `worker/schema.sql` |
| Production migrations | `worker/d1-migrations/0001`–`0004` |
| Historical (do not apply) migrations | `worker/migrations/0002`–`0004` |
| Local seed | `worker/seed.local.sql` |
| Local DB helpers | `scripts/setup-local.js`, `scripts/migrate-local.js`, `scripts/local-d1.js` |
| Frontend API clients | `src/api/*.js` (20 files) |
| Frontend request/auth layer | `src/api/request.js` (timeout + 401 refresh), `src/hooks/useAuth.jsx`, `src/utils/auth.js` |
| Pages | `src/pages/` (22 files) |
| Shared components | `src/components/` (27 files + subfolders) |
| Client utils | `src/utils/learnerProgress.js`, `courseDetails.js`, `coursePricing.js`, `auth.js` |
| Config | `src/config.js`, `wrangler.toml`, `.env.example` |

---

## 9. Audit conclusion

K-Hub is a **functional MVP-grade LMS** with working core flows (catalog, enrollment, payment review, lesson access, progress, reviews, staff dashboards). The highest-value improvements are in learner engagement (bookmarks, notes, position tracking, quizzes, certificates), teacher tooling (analytics, per-student progress, assignments), and operational reliability (audit logging, signed media, rate limiting, email configuration). None of these require changing the Cloudflare/D1/R2 architecture — all can be built on top of the existing stack.
