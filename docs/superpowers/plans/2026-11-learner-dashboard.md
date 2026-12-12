# Learner Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a responsive learning continuation area and recent lesson completions to My Courses.

**Architecture:** Extend the authenticated progress response with lesson and course titles, derive resume/recent selections with tested pure helpers, and pass lesson intent through URL query parameters to CourseAccess. CourseAccess remains responsible for enforcing lesson locks and choosing the next incomplete lesson.

**Tech Stack:** React 19, React Router 7, Cloudflare Worker/D1, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-learner-dashboard-design.md`

## Global Constraints

- Use persisted completion timestamps; do not add playback-position tracking.
- Never let a deep link bypass course lesson locks.
- Do not write to production D1 or deploy.
- Preserve existing payment-access and progress behavior.

## Review Focus

- No completion history: choose the first enrolled course with access.
- Most recent completion belongs to a pending/locked course: skip it.
- Lesson IDs or course metadata are missing: omit unusable recent-completion links.
- A requested lesson is locked or absent: do not open it.
- All lessons are complete: offer the first unlocked lesson for review.

---

### Task 1: Implement the learner dashboard

**Files:**
- Create: `src/utils/learnerProgress.js`
- Test: `src/utils/learnerProgress.test.js`
- Modify: `worker/index.js`
- Modify: `src/pages/MyCourses.jsx`
- Modify: `src/pages/CourseAccess.jsx`
- Modify: `WEBSITE_IMPROVEMENT_ROADMAP.md`

**Interfaces:**
- `getVisibleParts(subscription, parts)` returns the existing accessible lesson count.
- `getResumeCourse(entries, progress)` returns the most recently active accessible course, falling back to the first accessible course or `null`.
- `getNextLesson(lessons, completedIds)` returns the first unlocked incomplete lesson, or the first unlocked lesson for review.
- `getRecentCompletions(progress, limit = 5)` returns newest rows with lesson/course metadata.
- `GET /api/progress` keeps its existing fields and adds `lessonTitle` and `courseTitle`.

- [x] Run `node --test src/utils/learnerProgress.test.js` and confirm the missing helper causes the expected failure.
- [x] Implement the pure helpers and rerun the focused test.
- [x] Add progress metadata to the authenticated Worker query and use it in My Courses.
- [x] Add `resume=1` and `lessonId` deep-link handling without opening locked lessons.
- [x] Update the roadmap implementation status.
- [x] Run `node --test`, `npm run build`, local D1/API validation, and responsive browser checks.
- [x] Commit this completed increment with the required co-author trailer.
