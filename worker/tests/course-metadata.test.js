import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCourseMetadata, validateCourseMetadata } from '../courseMetadata.js';

test('normalizes missing and snake-case course decision metadata', () => {
  assert.deepEqual(normalizeCourseMetadata({
    learning_outcomes: '  Model a building  ',
    accessDuration: null,
  }), {
    learningOutcomes: 'Model a building',
    prerequisites: '',
    targetLearner: '',
    accessDuration: '',
    refundTerms: '',
  });
});

test('accepts decision metadata within its field limits', () => {
  assert.equal(validateCourseMetadata({
    learningOutcomes: 'x'.repeat(4000),
    prerequisites: 'x'.repeat(2000),
    targetLearner: 'x'.repeat(2000),
    accessDuration: 'x'.repeat(500),
    refundTerms: 'x'.repeat(2000),
  }), '');
});

test('rejects decision metadata that exceeds its field limit', () => {
  assert.equal(validateCourseMetadata({ learningOutcomes: 'x'.repeat(4001) }), 'Learning outcomes must be at most 4,000 characters.');
  assert.equal(validateCourseMetadata({ refundTerms: 'x'.repeat(2001) }), 'Refund terms must be at most 2,000 characters.');
});
