import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextLesson,
  getRecentCompletions,
  getRequestedLesson,
  getResumeCourse,
  getVisibleParts,
} from './learnerProgress.js';

test('resume selection prefers the enrolled course with the latest completion', () => {
  const entries = [
    { course: { id: 'course-a', parts: 4 }, sub: { active: true } },
    { course: { id: 'course-b', parts: 4 }, sub: { active: true } },
  ];
  const progress = [
    { courseId: 'course-a', completedAt: '2026-01-02T10:00:00Z' },
    { courseId: 'course-b', completedAt: '2026-01-03T10:00:00Z' },
  ];

  assert.equal(getResumeCourse(entries, progress).course.id, 'course-b');
});

test('resume selection skips courses without accessible lessons', () => {
  const entries = [
    { course: { id: 'pending', parts: 4 }, sub: { active: false, payments: [] } },
    { course: { id: 'ready', parts: 4 }, sub: { active: true } },
  ];

  assert.equal(getResumeCourse(entries, []).course.id, 'ready');
  assert.equal(getResumeCourse(entries.slice(0, 1), []), null);
});

test('next lesson is the first unlocked lesson not yet completed', () => {
  const lessons = [
    { id: 'one', orderIndex: 1, locked: false },
    { id: 'two', orderIndex: 2, locked: true },
    { id: 'three', orderIndex: 3, locked: false },
  ];

  assert.equal(getNextLesson(lessons, new Set(['one'])).id, 'three');
});

test('requested lesson selection ignores locked and missing lessons', () => {
  const lessons = [
    { id: 'open', locked: false },
    { id: 'locked', locked: true },
  ];

  assert.equal(getRequestedLesson(lessons, 'open').id, 'open');
  assert.equal(getRequestedLesson(lessons, 'locked'), null);
  assert.equal(getRequestedLesson(lessons, 'missing'), null);
});

test('recent completions are newest first and exclude missing lesson metadata', () => {
  const progress = [
    { lessonId: 'old', lessonTitle: 'Old lesson', courseTitle: 'Course', completedAt: '2026-01-01T10:00:00Z' },
    { lessonId: 'new', lessonTitle: 'New lesson', courseTitle: 'Course', completedAt: '2026-01-03T10:00:00Z' },
    { lessonId: 'orphan', courseTitle: 'Course', completedAt: '2026-01-04T10:00:00Z' },
  ];

  assert.deepEqual(
    getRecentCompletions(progress).map((row) => row.lessonId),
    ['new', 'old'],
  );
});

test('visible lesson count matches full and installment course access', () => {
  assert.equal(getVisibleParts({ active: true }, 4), 4);
  assert.equal(getVisibleParts({ paymentPlan: 'half', payments: [{ paid: true, status: 'approved' }] }, 5), 3);
  assert.equal(getVisibleParts({ active: false, payments: [] }, 4), 0);
});
