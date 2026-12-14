import test from 'node:test';
import assert from 'node:assert/strict';
import { filterPublicReviews, isTestReview } from '../src/reviews.js';

test('identifies connprobe and other test reviewers', () => {
  assert.equal(isTestReview({ username: 'connprobe', userEmail: 'x@y.com' }), true);
  assert.equal(isTestReview({ username: 'probe', userEmail: 'connectivity-probe@example.com' }), true);
  assert.equal(isTestReview({ userEmail: 'student@khub.test' }), true);
  assert.equal(isTestReview(null), false);
});

test('keeps real reviews in public responses', () => {
  const reviews = [
    { id: 'real', username: 'A student', userEmail: 'student@real-school.edu', rating: 5 },
    { id: 'test', username: 'connprobe', userEmail: 'connectivity-probe@example.com', rating: 4 },
  ];
  assert.deepEqual(filterPublicReviews(reviews).map((review) => review.id), ['real']);
  assert.deepEqual(filterPublicReviews(null), []);
});
