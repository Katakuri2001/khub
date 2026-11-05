export function getVisibleParts(subscription, parts) {
  const totalParts = Number(parts) || 4;
  if (!subscription) return 0;

  const payments = Array.isArray(subscription.payments) ? subscription.payments : [];
  const approvedCount = payments.filter((payment) =>
    payment.paid && (payment.status === 'approved' || (!payment.status && subscription.active)),
  ).length;

  if (subscription.paymentPlan === 'half') {
    if (approvedCount >= 2) return totalParts;
    if (approvedCount >= 1 || (subscription.active && payments.length === 0)) {
      return Math.ceil(totalParts / 2);
    }
    return 0;
  }

  return subscription.active ? totalParts : 0;
}

export function getResumeCourse(entries, progress) {
  const accessibleEntries = entries.filter(({ course, sub }) =>
    course && getVisibleParts(sub, course.parts || 4) > 0,
  );
  const accessibleById = new Map(
    accessibleEntries.map((entry) => [String(entry.course.id), entry]),
  );
  const latestProgress = [...progress]
    .filter((row) => Number.isFinite(Date.parse(row.completedAt)))
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));

  for (const row of latestProgress) {
    const entry = accessibleById.get(String(row.courseId));
    if (entry) return entry;
  }

  return accessibleEntries[0] || null;
}

export function getNextLesson(lessons, completedIds) {
  const completed = completedIds instanceof Set
    ? completedIds
    : new Set(Array.isArray(completedIds) ? completedIds.map(String) : []);
  const orderedUnlocked = lessons
    .map((lesson, index) => ({ lesson, index }))
    .filter(({ lesson }) => !lesson.locked)
    .sort((a, b) => {
      const orderDifference = (Number(a.lesson.orderIndex) || 0) - (Number(b.lesson.orderIndex) || 0);
      return orderDifference || a.index - b.index;
    })
    .map(({ lesson }) => lesson);

  return orderedUnlocked.find((lesson) => !completed.has(String(lesson.id)))
    || orderedUnlocked[0]
    || null;
}

export function getRequestedLesson(lessons, requestedLessonId) {
  if (requestedLessonId == null) return null;
  return lessons.find((lesson) =>
    String(lesson.id) === String(requestedLessonId) && !lesson.locked,
  ) || null;
}

export function getRecentCompletions(progress, limit = 5) {
  const count = Math.max(0, Math.floor(Number(limit) || 0));
  return progress
    .filter((row) =>
      row.lessonId
      && row.lessonTitle
      && row.courseTitle
      && Number.isFinite(Date.parse(row.completedAt)),
    )
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
    .slice(0, count);
}
