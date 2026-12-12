import test from 'node:test';
import assert from 'node:assert/strict';
import { getCourseDecisionSections, getFreePreviewLessons } from './courseDetails.js';

test('omits course decision sections that have no configured content', () => {
  assert.deepEqual(getCourseDecisionSections({
    learningOutcomes: '  ',
    prerequisites: null,
    targetLearner: '',
    accessDuration: '',
    refundTerms: '',
  }), []);
});

test('returns only configured course decision sections with trimmed values', () => {
  assert.deepEqual(getCourseDecisionSections({
    learning_outcomes: ' Build a project model \n Prepare a sheet set ',
    prerequisites: ' Basic computer skills ',
    refundTerms: ' Contact support within 7 days ',
  }), [
    { id: 'learningOutcomes', title: 'What you will learn', content: 'Build a project model\nPrepare a sheet set' },
    { id: 'prerequisites', title: 'Prerequisites', content: 'Basic computer skills' },
    { id: 'refundTerms', title: 'Refund terms', content: 'Contact support within 7 days' },
  ]);
});

test('offers previews only for explicitly free lessons with accessible media and an id', () => {
  const lessons = [
    { id: 'free-video', isFree: true, videoUrl: 'preview.mp4' },
    { id: 'free-pdf', is_free: true, pdfUrl: 'guide.pdf' },
    { id: 'locked', isFree: false, videoUrl: 'private.mp4' },
    { id: 'gated', isFree: true, locked: true, videoUrl: null },
    { isFree: true, videoUrl: 'no-id.mp4' },
  ];

  assert.deepEqual(getFreePreviewLessons(lessons).map((lesson) => lesson.id), ['free-video', 'free-pdf']);
});
