# Course Date Tracker — Design Doc

## Intent & Why
Admin users need to see when each course was created and last modified, directly on the course management cards. Currently the Admin Course Management page shows no dates at all, so admins can't tell how fresh a course's content is.

## Approach A (implement now) — Show existing dates in course cards
- **Scope**: UI-only change to `src/pages/admin/AdminCourseManagement.jsx`
- **Data**: `createdAt` and `updatedAt` already exist on every course row from the `courses` table and flow through `fetchCourses()` — no schema or worker changes needed
- **What changes**: Add a "Created" and "Updated" line beneath each course card's description/meta row, showing formatted dates
- **Non-goals**: No new DB columns, no new API endpoints, no separate content-upload-only timestamp (that's Approach B)

## Approach B (implement after A) — Dedicated lastContentUploaded date
- **Scope**: Schema migration + worker change + frontend display
- **Data**: New `lastContentUploaded` column on `courses` table, updated only when a lesson/video/PDF is created or modified (not when title/price change)
- **Migration**: `ALTER TABLE courses ADD COLUMN lastContentUploaded TEXT`
- **Worker**: Update `lastContentUploaded` in lesson create/update/delete handlers
- **Frontend**: Show `lastContentUploaded` alongside `createdAt`/`updatedAt`

## Constraints
- Keep the existing card design (spacious bento cards from the prior UI redesign)
- Dates must be human-readable (relative or short date format)
- Must not break existing course create/edit/delete flows

## Status: Both approaches complete

### Approach A (done) — Show existing dates in course cards
- **Files changed**: `src/pages/admin/AdminCourseManagement.jsx`
- **What**: Added "Created" and "Updated" dates to each course card, formatted with `toLocaleDateString()`
- **Data**: Used existing `createdAt`/`updatedAt` from the API — no schema or worker changes needed

### Approach B (done) — Dedicated lastContentUploaded date
- **Migration**: `worker/d1-migrations/0024_course_last_content_uploaded.sql` — `ALTER TABLE courses ADD COLUMN lastContentUploaded TEXT`
- **Schema**: Added `lastContentUploaded TEXT` to `worker/schema.sql` courses table
- **Worker** (`worker/index.js`):
  - POST /api/courses/<id>/lessons → updates `lastContentUploaded` after lesson creation
  - DELETE /api/lessons/<id> → updates `lastContentUploaded` after lesson deletion
- **Frontend** (`src/pages/admin/AdminCourseManagement.jsx`): Added "Content uploaded" line to each course card, falls back to `updatedAt` if `lastContentUploaded` is null