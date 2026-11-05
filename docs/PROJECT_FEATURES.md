# K-Hub Project Overview and Current Features

This document describes the application and features implemented in the repository. It is intended as a guide to what is available now, not a list of roadmap proposals. Some features depend on the Cloudflare environment being configured as described below.

## What K-Hub is

K-Hub is a web-based learning platform. Visitors can browse courses and learning resources; learners can submit course payments, access lessons, and track completion; teachers can manage assigned course lessons; and administrators can manage the platform.

## Application architecture

| Area | Implementation |
| --- | --- |
| Web client | React 19 single-page app, built with Vite and Tailwind CSS 4 |
| Navigation | React Router 7 |
| API | Cloudflare Worker in `worker/index.js` |
| Relational data | Cloudflare D1, bound to the Worker as `KHUB_DB` |
| Uploaded media | Cloudflare R2, bound to the Worker as `KHUB_UPLOADS` |
| Public web hosting | Cloudflare Pages |
| Older implementation | `server/` contains a legacy Express/MongoDB backend and is not the active production API |

The root `wrangler.toml` configures the current Worker and its D1/R2 bindings. `cloudflare/worker/` is a separate scaffold, not the Worker entry point used by that configuration. The client API base URL can be set with `VITE_API_URL`.

## User roles

- **Visitor:** Can view public pages, course listings and details, articles, and other published content. Authentication is required for learner-specific and staff tools.
- **Learner (`user`):** Can submit payment proof, view enrolled courses, access unlocked lessons, track lesson completion, and submit course reviews.
- **Teacher:** Can work with courses assigned to their account, manage lessons and lesson materials, review subscriber information, and respond to meeting/support requests provided through the teacher portal.
- **Administrator (`admin`):** Has platform-wide management access, including accounts, courses, subscriptions, content, settings, and support.
- **Sub-admin (`subadmin`):** Has staff access with permissions enforced by the API; some account-management actions are restricted compared with an administrator.

The frontend guards staff pages for navigation and usability. The Worker also authenticates requests and applies role and resource-level permission checks; hiding a page in the client is not the API's authorization boundary.

## Current features

### Public site

- **Home (`/`):** Public landing page and navigation into the learning platform.
- **Membership (`/Membership`):** Displays membership information and available plans.
- **Course catalog (`/Course`):** Browse available courses and open their detail pages.
- **Course details (`/course/:id`):** Shows course information, instructor, course level, duration and lesson counts where supplied, curriculum, pricing, and available free previews. Optional course information includes learning outcomes, prerequisites, intended learners, access duration, and refund terms. A branded course header remains visible when a course cover is missing or cannot load.
- **Bundles (`/bundle/:id`):** View a course bundle and its included courses.
- **Blog (`/Blog`, `/blog/:id`):** Browse and read published articles.
- **Course-specific page (`/Course/AutoCAD`):** A dedicated AutoCAD learning/promotional page.
- **Help and support (`/help`, `/support`):** Help/FAQ content and a contact form for support requests.
- **Teacher application (`/TeacherApplicationForm`):** Submit an application to teach on the platform.
- **Intro animation:** Shown once per browser session after it is completed.
- **Not-found page:** Handles unknown frontend routes.

### Account access

- **Sign up (`/signup`) and sign in (`/login`, `/LoginForm`).**
- **Session handling:** The client supports authentication, refresh, validation, and logout through the Worker API.
- **Password recovery (`/forgot-password`, `/reset-password`) and email-verification API flows:** These require the appropriate Worker email service configuration to send messages; see [Configuration-dependent features](#configuration-dependent-features).
- **Change password:** Available in staff account interfaces.

### Learner enrollment and learning

- **Checkout (`/checkout`):** Select a full or two-installment payment plan, follow the configured QR payment instructions, upload payment proof, and submit an enrollment request. The displayed total includes the current 5% tax calculation.
- **Manual payment review:** Enrollment and installment proofs remain pending until reviewed by staff. Rejected proofs can be resubmitted; a review note may be shown to the learner.
- **Installment access:** After approval of the first installment, the first part of a course is available. Approval of the remaining installment unlocks full access. A full-plan enrollment unlocks course content after approval.
- **My Courses (`/my-courses`):** Review enrollment and payment status, see course completion progress, continue learning, and see recent lesson completions. Learners can upload the next installment's proof and resubmit a rejected proof where applicable.
- **Course player (`/course-access`, `/course-access/:id`):** Browse the course lesson list, open unlocked lessons, play supported video sources or open external resources, download available lesson PDFs, and mark lessons complete. Learners can resume at their next incomplete lesson.
- **Access protection:** The API returns lesson access information according to subscription status and does not expose locked lesson media URLs to ordinary learners. Explicitly free lessons can be previewed without a paid enrollment.
- **Course reviews:** Learners can submit ratings and comments; reviews are displayed on course pages and can be moderated by staff.
- **User dashboard (`/user-dashboard`):** Provides a learner-facing overview that includes course, review, and notification-related information.

Progress is stored as lesson completion, not as a timestamp within a video. No video-position bookmarking is implemented.

### Teacher portal

At `/teacher`, authenticated teachers can:

- View courses assigned to their account.
- Add and remove lessons for those courses.
- Mark lessons free or paid and add a video/resource link or PDF material.
- View course subscriber and payment-plan status.
- Review and reply to meeting/support requests routed to the teacher.

The portal's course and lesson operations are backed by the API. Some teacher-facing feedback/comment presentation is currently static sample content rather than a live course-comment feed.

### Administrator and sub-administrator tools

At `/admin`, the staff dashboard currently provides:

- **Overview and analytics:** Platform statistics, subscription trends, and teacher application review.
- **Course management:** Create and update course descriptions, covers, categories, assigned instructors, price/discount, duration, level, featured status, publication state, and optional course decision information (outcomes, prerequisites, target learner, access duration, and refund terms). Draft and coming-soon states are supported.
- **Course lessons:** Manage lesson records and their media.
- **Users and subscriptions:** Manage student, teacher, sub-admin, and admin accounts according to permissions; review and update subscription and payment status.
- **Reviews:** View and moderate course reviews.
- **Platform settings:** Manage membership plan content, FAQs, payment QR details, bundles, and administrator password.
- **Content and uploads:** Publish/manage news and announcements and manage uploaded files.
- **Support messages (`/admin/support`):** Review and respond to incoming support requests.

The separate `/admin-setup` page provides the account setup flow. Access to administrator functions is subject to server-side authorization.

## API and data

The Worker provides authentication and API routes for courses and lessons, statistics, news, categories, bundles, settings, support, teachers, notifications, subscriptions, uploads, reviews, learner progress, blog content, and staff account management. It also exposes a health endpoint. The implementation and permission rules live in `worker/index.js`.

The canonical database schema in `worker/schema.sql` includes these principal tables:

| Table | Purpose |
| --- | --- |
| `users` | Learner and staff accounts, roles, status, and verification state |
| `refresh_sessions` | Revocable, expiring authentication refresh sessions |
| `password_reset_tokens`, `email_verification_tokens` | One-time account recovery and verification tokens |
| `courses`, `lessons` | Course catalog, publication/metadata, lesson structure, and media references |
| `subscriptions` | Enrollment, payment-plan, payment-proof, and approval state |
| `lesson_progress` | Per-user lesson completion records |
| `categories`, `bundles` | Course categorization and grouped course offers |
| `reviews` | Course ratings and comments |
| `teachers`, `notifications` | Teacher records and routed requests/notifications |
| `uploads` | Uploaded file metadata and media references |
| `settings`, `system_settings` | Platform configuration |
| `news`, `blog` | Announcements and articles |
| `legacy_courses` | Retained legacy course-import information |

Production D1 migrations are in `worker/d1-migrations/`. Older scripts under `worker/migrations/` are historical and are not the current production migration path. Local D1 setup uses the canonical schema plus the local migration helper; do not use local setup commands as a substitute for reviewing production migration status.

## Configuration-dependent features and limits

- Password recovery and email verification require the Cloudflare Email Service `EMAIL` binding and the required sender configuration (including `PASSWORD_RESET_FROM`). Without these, password recovery cannot send its message.
- Course payment is **manual**: the platform displays a configured QR/payment instruction, accepts uploaded proof, and waits for staff review. No automatic card payment processor is implemented.
- Course decision fields are optional and only provide accurate information when course staff populate them. No universal refund period or refund guarantee is implied.
- Reviews exist, but the platform does not currently enforce verified-purchase status for review submission.
- Lesson progress records completions; it does not persist video playback position.
- Public deployment uses Cloudflare-provided Pages and Workers hostnames in the checked-in configuration. A custom domain is not configured there.

## Local development and validation

Requirements: Node.js 20.19 or later.

```bash
npm ci
npm run db:setup:local
```

The local database setup creates an isolated Wrangler D1 database and seeds synthetic courses and role-based accounts. It stores generated local credentials/secrets in ignored local files; those credentials are for local testing only.

Run the API and frontend in separate terminals:

```bash
npm run dev:api
npm run dev
```

The API is served locally on port `8787`; the Vite frontend is served on port `3000` and should use the local API URL. Use `/admin`, `/teacher`, and `/my-courses` to exercise the respective role views.

Useful repository commands:

```bash
npm run db:migrate:local
npm run lint
npm run build
node --test
```

`node --test` runs the Node test suite; there is no `npm test` script defined in `package.json`.

## Deployment

The repository has separate GitHub Actions workflows for the Cloudflare Pages frontend and Worker API. The frontend build receives `VITE_API_URL`; the Worker deployment uses the root Wrangler configuration and secrets. Deployment requires Cloudflare credentials and Worker secrets configured in the deployment environment.

The root Wrangler configuration targets the production Worker, D1 database, and R2 bucket. Keep local verification commands explicitly local and do not apply migrations to, write to, or deploy production resources without explicit authorization.

## Repository map

- `src/pages/` — public, learner, teacher, and admin pages.
- `src/components/` — shared navigation, layout, and interface components.
- `src/api/` — frontend API clients.
- `src/utils/` — shared client-side calculations and feature helpers.
- `worker/index.js` — active Cloudflare Worker API.
- `worker/d1-migrations/` — current production D1 migration history.
- `worker/schema.sql` — canonical database schema used by local setup.
- `worker/tests/` — Worker-focused Node tests.
- `scripts/` — local database and deployment preparation utilities.
- `docs/` — project and operational documentation.
- `server/` — legacy backend; not the configured production API.
