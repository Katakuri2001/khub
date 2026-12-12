# Phase 2 — Teacher Experience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement teacher-facing features: analytics dashboard, student management with individual progress tracking, assignments with grading, quizzes, performance reports, course announcements, scheduled lesson publishing, teaching calendar, and course feedback management. All teacher-scoped — teachers can only see their own courses' data.

**Architecture:** Additive D1 migrations for new tables/columns, Worker API endpoints with teacher ownership verification (author email or instructorId match), React frontend components in the existing Teacher portal (`src/pages/Teacher.jsx`). No new technology.

**Spec:** `docs/product-roadmap/DEVELOPMENT_ROADMAP.md` (Phase 2, P2 items 1–9) and `docs/product-roadmap/PRODUCT_IMPROVEMENT_PROPOSALS.md` (Section B).

**Tech Stack:** Cloudflare Workers, D1, R2, React 19, Node `--test`.

## Global Constraints

- Cloudflare-only stack: Workers + D1 + R2. No new backend/database technology.
- Migrations are additive only (no `DROP TABLE`, no destructive `ALTER`).
- Migration naming: `worker/d1-migrations/NNNN_description.sql`, continuing from `0016`.
- Update `worker/schema.sql` canonical schema to match all migrations.
- **Critical security constraint:** Every teacher endpoint must verify the teacher owns the course (`author` email or `instructorId`). Teachers must never see another teacher's students, grades, or platform-wide data.
- Test only against local D1 (`khub-local`).
- Frontend follows existing patterns in `src/pages/Teacher.jsx` and `src/components/`.

## Review Focus

1. **Teacher cross-course access** → Teacher A must get 403 when accessing Teacher B's course data (students, grades, analytics)
2. **Teacher self-course access** → Teacher can access their own course's students, assignments, quizzes, announcements
3. **Student data privacy** → Teacher sees only students enrolled in their own courses
4. **Quiz auto-grading** → Correct answers must be computed accurately
5. **Scheduled lesson gating** → Lessons with future `schedulePublishAt` are locked for non-staff
6. **Missing migration columns** → `schedulePublishAt`, `teacherResponse` must exist before frontend uses them

---

## Task Structure

### Task 1: Phase 2 Database Migrations (batch)

**Files:**
- Create: `worker/d1-migrations/0017_assignments.sql`
- Create: `worker/d1-migrations/0018_quizzes.sql`
- Create: `worker/d1-migrations/0019_course_announcements.sql`
- Create: `worker/d1-migrations/0020_teaching_calendar.sql`
- Create: `worker/d1-migrations/0021_lesson_scheduling.sql`
- Create: `worker/d1-migrations/0022_review_response.sql`
- Modify: `worker/schema.sql`
- Test: `worker/tests/migrations-phase2.test.js`

**Interfaces:**
- Consumes: existing `courses`, `lessons`, `users`, `reviews` tables.
- Produces: `assignments`, `assignment_submissions`, `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_answers`, `course_announcements`, `teaching_events` tables; `lessons.schedulePublishAt`, `reviews.teacherResponse` columns.

- [ ] **Step 1-6: Implement migrations 0017–0022**
- [ ] **Step 7: Update `worker/schema.sql`**
- [ ] **Step 8: Run migration locally + test**
- [ ] **Step 9: Commit**

---

### Task 2: Teacher-scoped API middleware + course ownership check

**Files:**
- Modify: `worker/index.js` — add `isTeacherOfCourse(db, user, courseId)` helper
- Test: `worker/tests/teacher-auth.test.js`

**Interfaces:**
- Consumes: `authenticateOptional`, `queryCourseById`, user JWT.
- Produces: boolean helper used by all teacher endpoints to enforce course ownership.

- [ ] **Step 1-4: Same pattern**

---

### Task 3: Teacher analytics API

**Files:**
- Modify: `worker/index.js` — add `handleApiTeacherAnalytics` + route
- Test: `worker/tests/teacher-analytics.test.js`

**Interfaces:**
- Consumes: `courses`, `lesson_progress`, `subscriptions`, `reviews` tables (teacher-scoped).
- Produces: `GET /api/teacher/analytics` and `GET /api/teacher/courses/:courseId/analytics`.

- [ ] **Step 1-4: Same pattern**

---

### Task 4: Student management & individual progress API

**Files:**
- Modify: `worker/index.js` — add `handleApiTeacherStudents` + route
- Test: `worker/tests/teacher-students.test.js`

**Interfaces:**
- Consumes: `courses`, `subscriptions`, `lesson_progress`, `users` tables (teacher-scoped).
- Produces: `GET /api/teacher/courses/:courseId/students` and `.../students/:userId/progress`.

- [ ] **Step 1-4: Same pattern**

---

### Task 5: Assignments API (creation, submission, grading)

**Files:**
- Modify: `worker/index.js` — add `handleApiAssignments` + route
- Test: `worker/tests/assignments.test.js`

**Interfaces:**
- Consumes: `assignments`, `assignment_submissions`, `courses` tables.
- Produces: `GET/POST/PUT/DELETE /api/assignments`, `GET /api/assignments/:id/submissions`, `POST /api/assignments/:id/submit`, `PUT /api/submissions/:id/grade`.

- [ ] **Step 1-4: Same pattern**

---

### Task 6: Quizzes API (authoring, attempts, auto-grading)

**Files:**
- Modify: `worker/index.js` — add `handleApiQuizzes` + route
- Test: `worker/tests/quizzes.test.js`

**Interfaces:**
- Consumes: `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_answers`, `courses` tables.
- Produces: `GET/POST/PUT/DELETE /api/quizzes`, `GET /api/quizzes/:id/questions`, `POST /api/quizzes/:id/attempt`, `GET /api/quizzes/:id/attempts`.

- [ ] **Step 1-4: Same pattern**

---

### Task 7: Course announcements API

**Files:**
- Modify: `worker/index.js` — add `handleApiCourseAnnouncements` + route
- Test: `worker/tests/announcements.test.js`

**Interfaces:**
- Consumes: `course_announcements`, `courses` tables.
- Produces: `GET/POST/PUT/DELETE /api/courses/:id/announcements`.

- [ ] **Step 1-4: Same pattern**

---

### Task 8: Scheduled lesson publishing + teaching calendar API

**Files:**
- Modify: `worker/index.js` — extend lesson CRUD with `schedulePublishAt`, add `handleApiTeachingCalendar` + route
- Test: `worker/tests/lesson-scheduling.test.js`, `worker/tests/teaching-calendar.test.js`

**Interfaces:**
- Consumes: `lessons` (schedulePublishAt), `teaching_events` tables.
- Produces: Lesson CRUD extended, `GET/POST/PUT/DELETE /api/teacher/calendar`.

- [ ] **Step 1-4: Same pattern**

---

### Task 9: Course feedback (teacher responses to reviews) API

**Files:**
- Modify: `worker/index.js` — extend `PUT /api/reviews/:id` with `teacherResponse`
- Test: `worker/tests/review-response.test.js`

**Interfaces:**
- Consumes: `reviews` (teacherResponse column).
- Produces: `PUT /api/reviews/:id/response`.

- [ ] **Step 1-4: Same pattern**

---

### Task 10: Frontend components for Phase 2 teacher features

**Files:**
- Create: `src/components/teacher/TeacherAnalytics.jsx`
- Create: `src/components/teacher/StudentRoster.jsx`
- Create: `src/components/teacher/StudentProgress.jsx`
- Create: `src/components/teacher/AssignmentBuilder.jsx`
- Create: `src/components/teacher/AssignmentSubmissions.jsx`
- Create: `src/components/teacher/QuizBuilder.jsx`
- Create: `src/components/teacher/QuizAttempt.jsx`
- Create: `src/components/teacher/CourseAnnouncements.jsx`
- Create: `src/components/teacher/TeachingCalendar.jsx`
- Modify: `src/pages/Teacher.jsx` — add new tabs and integrate components

**Interfaces:**
- Consumes: new API endpoints from Tasks 2–9.
- Produces: UI components integrated into Teacher portal.

- [ ] **Step 1-10: Create/modify components**
- [ ] **Step 11: Run lint + build**
- [ ] **Step 12: Commit**

---

## Self-Review

1. **Spec coverage:** Every Phase 2 item maps to a task:
   - Teacher analytics → Task 3
   - Student management & progress → Task 4
   - Assignments + grading → Task 5
   - Quizzes → Task 6
   - Performance reports → Task 4 (progress data) + Task 3 (analytics)
   - Course announcements → Task 7
   - Scheduled lesson publishing → Task 8
   - Teaching calendar → Task 8
   - Course feedback (teacher responses) → Task 9

2. **Step scan:** Each step is one actionable item with a checkable result.

3. **Type consistency:** All table/column names match migrations and schema updates in Task 1. Teacher ownership check uses `author` email or `instructorId` consistently.

4. **Review Focus:** All 6 failure modes have tests in owning tasks (Task 2 covers cross-course access; Task 8 covers scheduled lesson gating).

5. **Proportion:** Plan is proportional to the spec section it implements.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-11-06-phase-2-teacher-experience.md`. Proceeding with Native execution since all tasks share `worker/index.js` and D1 migrations.
