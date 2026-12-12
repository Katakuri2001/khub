# Course Date Tracker — Approach B Design Doc

## Intent & Why
Approach A shows `createdAt`/`updatedAt` on course cards, but `updatedAt` changes on any edit (title, price, description) — not just when content is uploaded. Admins need a dedicated "last content uploaded" date that only moves when a lesson, video, or PDF is added or modified, so they can tell at a glance whether a course has fresh content.

## Scope
1. **Schema migration**: Add `lastContentUploaded TEXT` column to `courses` table
2. **Worker**: Update `lastContentUploaded = <now>` when a lesson is created, updated, or deleted (not when course metadata changes)
3. **Frontend**: Show "Last content uploaded" date on each course card in Admin Course Management, alongside Created/Updated

## Schema change
Add to `worker/schema.sql` in the `courses` table:
```sql
lastContentUploaded TEXT,
```
Plus a migration file (e.g., `worker/d1-migrations/00XX_last_content_uploaded.sql`):
```sql
ALTER TABLE courses ADD COLUMN lastContentUploaded TEXT;
```

## Worker changes
In `worker/index.js`, lesson handlers:
- `POST /api/courses/<id>/lessons` — after creating a lesson, `UPDATE courses SET lastContentUploaded = ? WHERE id = ?`
- `PUT /api/courses/<id>/lessons/<lessonId>` — same update
- `DELETE /api/lessons/<id>` — same update

Also update `fetchCourses()` response to include `lastContentUploaded` (it already selects `*` from courses, so it will flow through automatically once the column exists).

## Frontend changes
`src/pages/admin/AdminCourseManagement.jsx` — add a "Content uploaded" line to each course card's date row:
- "Last content uploaded: {date}" or "—" if never
- Falls back to `updatedAt` if `lastContentUploaded` is null

## Non-goals
- No per-lesson audit log (that's a separate feature)
- No date filter on the course list (could be added later)

## Open question
Should "Last content uploaded" also update when a course's `published` status changes? (Publishing isn't content upload per se, but it affects visibility.)

---

If this looks right, I'll implement Approach B: schema migration → worker changes → frontend display.