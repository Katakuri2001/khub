# K-Hub Website Brief (for UI improvement)

## What the product is
**K-Hub** (knowledgehubmm.com) is an online learning platform for Myanmar. Students browse courses, pay by **manual QR transfer** (KBZPay / Wave Money / CB Pay) with screenshot proof, an **admin approves** the payment, then lessons unlock. Supports a 2-installment "half" plan. Roles: `user`, `teacher`, `subadmin`, `admin`.

## Tech stack (frontend)
- React 19 + Vite (rolldown) + react-router-dom v7, SPA
- **Tailwind CSS v4** (`@tailwindcss/vite`) — no component framework (no MUI/antd), everything hand-rolled
- react-icons v5 (Fa6/Md sets) + custom SVG set (`src/components/Icons.jsx`)
- Entry: `index.html` → `src/main.jsx` → `src/App.jsx`; stylesheets: `src/styles/futuristic.css`, `custom.css`, `design-system.css`, `live.css`

## Design system (logo-matched, practical learning theme)
- **Palette**: logo teal `#49BBBD`; deep logo navy `#0B245C`; logo gold `#F8D410`; logo orange `#F0781E`; navy-charcoal background `#0D1423`; raised surface `#14243A`
- **Fonts**: Georgia-style editorial headings via `font-Lexend`; Poppins body via `font-Poppins`. Both original font files remain bundled.
- **Reusable utility classes** (defined in the styles/*.css files):
  - Buttons: `btn-neon` (legacy name; now a solid logo-teal button)
  - Surfaces: `glass-morphism` (legacy name; now an opaque surface), `card-futuristic`, `card-title`
  - Backgrounds: `bg-animated` (legacy name; now a static charcoal background), `khub-hero-radial`, `gradient-text` (solid accent text)
  - Inputs/pills: `khub-input`, `khub-pill-dark`, `khub-pill-outline`
  - Motion: legacy reveal/glow/float helpers are disabled in the shared foundation; reduced-motion preferences are respected globally
- Sticky opaque navbar and shared footer. The homepage now uses a left-aligned learning-focused hero with course discovery actions and photography, followed by a practical four-step enrollment guide in place of its decorative photo banner. Logo teal, navy, gold, and orange are used as the shared brand palette.
- The existing one-session intro/splash is still part of the app; its behavior was not changed in this visual update.
- Styles load from `src/main.jsx` in this order: `index.css`, `futuristic.css`, `custom.css`, `design-system.css`, `mobile.css`.

## Routes & pages (all in `src/pages/`, guarded by role checks)

| Route | Page | Function |
|---|---|---|
| `/` | Home.jsx | Marketing landing: hero, animated course grid (skeleton loaders), stats bar with animated count-up numbers on scroll, live reviews feed (WebSocket with green "Live" pulse indicator, auto-fallback to polling), testimonials marquee, FAQ accordion |
| `/Course` | Course.jsx | Catalog: featured-course carousel, text search, category filter chips, course card grid |
| `/course/:id` | CourseDetail.jsx | Detail: hero banner, overview cards (certificate, lifetime access), curriculum list, price sidebar with discount %, Buy Now → checkout, star-rating summary with 5→1 breakdown bars, student reviews CRUD, video preview modal |
| `/Course/AutoCAD` | AutoCAD.jsx | Static promo page for AutoCAD course + carousel |
| `/Membership` | Membership.jsx | Pricing plan cards (rendered only if admin has defined plans) |
| `/checkout` | Checkout.jsx | Plan picker (**Full** vs **Half = 2×50% + 5% fee**), admin's payment QR image, transfer instructions, payment-screenshot upload, submit |
| `/my-courses` | MyCourses.jsx | Enrolled courses with SVG progress rings, status badges (Active / "Installment N/2 Paid" / "Under Review"), second-installment payment modal, Continue Learning buttons |
| `/course-access/:id` | CourseAccess.jsx | The learning view: lesson sidebar with lock icons / "Free Preview" tags / completion checkmarks, percent-complete bar, video player (YouTube/Vimeo iframe embeds, mp4 files, PDF downloads, external links), Mark Complete, Request 1-on-1 meeting |
| `/user-dashboard` | UserDashboard.jsx | Student hub: my courses, my reviews, meetings inbox |
| `/login`, `/LoginForm` | Login.jsx | Sign-in; redirects by role after login (admin→/admin, teacher→/teacher, user→home). "Forgot password?" button exists but is inert |
| `/signup` | Signup.jsx | Registration with live 4-segment password-strength meter |
| `/TeacherApplicationForm` | TeacherApplication.jsx | Multi-section application form + CV upload |
| `/support` | Support.jsx | Public contact form |
| `/help` | Help.jsx | Help center = FAQ list |
| `/Blog` | Blog.jsx | Blog listing: search, tag chips, pagination (3/page). Subscribe box is decorative |
| `/teacher` | Teacher.jsx | Teacher portal: tabs My Courses / Subscribers / Comments / Appointments; lesson manager (add lesson: title, video URL, PDF upload, free-preview toggle); reply to student meeting requests |
| `/admin` | admin/AdminDashboard.jsx | Tabbed admin console (details below) |
| `/admin-setup` | adminsetup/AdminSetup.jsx | Bootstrap first admin using setup key |
| `/admin/support` | admin/AdminSupport.jsx | Support inbox with modal viewer, mark-handled |

## Admin dashboard tabs (`src/pages/admin/`)
1. **Overview & Analytics** — stat cards (students, courses, active subs, est. revenue), per-course subscriber/conversion bars, 14-day revenue bar chart, teacher-applications approve/reject panel
2. **Course Management** — create/edit/delete courses (title, price, cover, category auto-created, teacher assignment, featured/published toggles), seed demo data button
3. **Users & Subscriptions** — accounts table with tabs Students/Teachers/Sub-Admins + "Create Role" form; subscriptions queue where admins view payment-proof screenshots and Approve/Revoke access
4. **Reviews Management** — moderation table with search/rating filters
5. **Platform Settings** — membership-plans editor, FAQ manager, payment-QR upload, course-bundles creator
6. **Content & Uploads** — news/announcements, media library (thumbnails, delete, clear all)

## Video playback
`R2VideoPlayer.jsx`: full-screen dark-overlay modal with native HTML5 `<video controls>`, autoplay attempt, "Open in new tab", close. Streams from `{api}/r2/{key}`. A separate inline player in CourseAccess handles YouTube/Vimeo/mp4/PDF per lesson.

## Auth behavior (affects UI states)
- JWT in localStorage + HttpOnly refresh cookie; silent refresh on 401
- Role-aware navbar avatar: routes admins→/admin, teachers→/teacher, users→/user-dashboard
- Notification bell badge for unanswered meeting replies
- Route guard redirects anonymous users to `/login`; wrong roles back to `/`

## Known UI issues / dead areas (don't build on these)
- Blog "Read more" links to `/blog/:id` which has **no route**
- "Forgot password?" has no handler
- Legacy duplicates exist but are unused: `src-old-design/`, `src/components/user/`, `src/components/admin/`, `src/components/teacher/TeacherDashboard.jsx`, duplicate `Footer`/`CourseDropdown` copies — active code lives in `src/pages/` + top-level `src/components/`
- Unused deps: `ogl`, practically `styled-components` (only in an orphaned Loader)
- No 404/catch-all page exists
- AI-powered FAQ module exists in old dead code; current FAQs are plain settings-driven

## Remaining UI improvement targets
1. Add a proper 404 page and blog detail route
2. Wire up forgot-password flow (backend endpoints already exist)
3. Continue refining checkout clarity and installment explanation
4. Mobile responsiveness pass on navbar dropdowns and admin tables
5. Standardize empty/loading/error states (skeletons exist only on Home grid)
6. Continue accessibility checks for focus states, touch targets, contrast, and icon-only controls
