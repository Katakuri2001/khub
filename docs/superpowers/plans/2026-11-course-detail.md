# Course Detail Implementation Plan

**Goal:** Make course pages useful and trustworthy for enrollment decisions.

**Architecture:** Add optional course decision metadata through the existing Worker/D1 course API and admin editor. Share checkout price calculations with the public detail page. Use the existing gated lessons API for curriculum and free previews.

**Tech Stack:** React 19, Cloudflare Worker/D1, SQLite migrations, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-course-detail-design.md`

## Constraints

- Do not invent course outcomes, access duration, or refund terms.
- Preserve the existing 5% checkout tax and payment/access behavior.
- Do not expose locked lesson media or write to production D1.
- Keep the course detail and admin editor responsive.

## Tasks

### Task 1: Persist optional course decision metadata

**Files:** `worker/d1-migrations/0004_course_decision_metadata.sql`, `worker/index.js`, `src/pages/admin/AdminCourseManagement.jsx`

- Add and wire optional outcomes, prerequisites, target learner, access duration, and refund terms.
- Validate field lengths in the Worker.
- Run local D1 migration and verify existing rows remain compatible.

### Task 2: Share exact checkout pricing and test it

**Files:** `src/utils/coursePricing.js`, `src/utils/coursePricing.test.js`, `src/pages/Checkout.jsx`

- Extract the existing 5% tax, total, and two-installment rounding logic.
- Keep Checkout calculations unchanged and cover cent-rounding behavior with literal expectations.

### Task 3: Improve the public course decision page

**Files:** `src/pages/CourseDetail.jsx`, `src/utils/courseDetails.js`, `src/utils/courseDetails.test.js`

- Render only configured decision metadata.
- Show factual course facts, curriculum, and playable free previews using the gated lessons response.
- Show total cost, tax, and installment amounts consistent with Checkout.
- Remove unsupported generic learning-outcome and refund claims.

### Task 4: Verify and commit this roadmap increment

- Update `WEBSITE_IMPROVEMENT_ROADMAP.md`.
- Run unit tests, build, focused lint, and local D1/API checks.
- Verify desktop and phone layouts in the browser.
- Commit the completed increment with the required co-author trailer; do not push, deploy, or merge.
