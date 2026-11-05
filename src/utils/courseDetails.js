const DECISION_SECTIONS = [
  { id: 'learningOutcomes', alias: 'learning_outcomes', title: 'What you will learn' },
  { id: 'prerequisites', alias: 'prerequisites', title: 'Prerequisites' },
  { id: 'targetLearner', alias: 'target_learner', title: 'Who this course is for' },
  { id: 'accessDuration', alias: 'access_duration', title: 'Access duration' },
  { id: 'refundTerms', alias: 'refund_terms', title: 'Refund terms' },
];

export function getCourseDecisionSections(course = {}) {
  return DECISION_SECTIONS.flatMap(({ id, alias, title }) => {
    const content = String(course[id] ?? course[alias] ?? '')
      .split('\n')
      .map((line) => line.trim())
      .join('\n')
      .trim();
    return content ? [{ id, title, content }] : [];
  });
}

export function getFreePreviewLessons(lessons = []) {
  return lessons.filter((lesson) => {
    const isFree = lesson.isFree === true || lesson.is_free === true;
    const hasAccessibleMedia = [
      lesson.videoUrl,
      lesson.video_url,
      lesson.url,
      lesson.pdfUrl,
      lesson.pdf_url,
    ].some((value) => String(value || '').trim());
    return lesson.id != null && isFree && lesson.locked !== true && hasAccessibleMedia;
  });
}
