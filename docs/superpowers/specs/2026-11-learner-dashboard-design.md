# Learner Dashboard Design

## Intent

Help enrolled learners resume useful course work and revisit completed lessons, using completion records already saved by K-Hub.

## Goals

- Show a prominent next step for the most recently active course, or the first accessible course when no completion history exists.
- Resume the first unlocked incomplete lesson, using lesson ordering from the course viewer.
- Show up to five recent completions with links back to their lessons.
- Keep completion data sourced from the authenticated Worker API so it remains available across refreshes and devices.

## Non-goals

- Persisting playback position, bookmarks, notes, or certificates.
- Changing course access, payment, lesson completion, or progress percentage rules.
- Writing to production D1 or deploying.

## Approaches

1. **Add progress metadata to the existing endpoint (selected):** return lesson and course titles alongside each user's existing progress rows; this avoids an extra API call per course and keeps authorization unchanged.
2. **Fetch each course's lessons from the dashboard:** reuses the lesson API but adds multiple requests and still does not identify completion timestamps' lesson titles without more mapping.
3. **Add a new dashboard endpoint:** returns purpose-built cards but duplicates progress and access concepts for a small UI increment.

The existing endpoint is the simplest reliable source because it already returns only the authenticated user's completion records.

## Constraints and behavior

- Use persisted `completedAt`, `lessonId`, and `courseId`; do not imply video-position resume.
- Select only unlocked lessons in the course viewer.
- Deep links identify a lesson by query parameter and must not bypass course locking.
- Preserve the current course dashboard and payment-access behavior.
- Validate locally only; no production writes or deployment.
