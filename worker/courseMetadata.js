const COURSE_METADATA_FIELDS = {
  learningOutcomes: { alias: 'learning_outcomes', label: 'Learning outcomes', limit: 4000 },
  prerequisites: { alias: 'prerequisites', label: 'Prerequisites', limit: 2000 },
  targetLearner: { alias: 'target_learner', label: 'Target learner', limit: 2000 },
  accessDuration: { alias: 'access_duration', label: 'Access duration', limit: 500 },
  refundTerms: { alias: 'refund_terms', label: 'Refund terms', limit: 2000 },
};

export function normalizeCourseMetadata(course = {}) {
  return Object.fromEntries(
    Object.entries(COURSE_METADATA_FIELDS).map(([field, { alias }]) => [
      field,
      String(course[field] ?? course[alias] ?? '').trim(),
    ]),
  );
}

export function validateCourseMetadata(course = {}) {
  const metadata = normalizeCourseMetadata(course);
  for (const [field, { label, limit }] of Object.entries(COURSE_METADATA_FIELDS)) {
    if (metadata[field].length > limit) {
      return `${label} must be at most ${limit.toLocaleString('en-US')} characters.`;
    }
  }
  return '';
}
