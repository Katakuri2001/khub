const TEST_IDENTITY_PATTERN =
  /connprobe|connectivity-probe|@example\.(com|net|test)$|@khub\.test$/i;

export function isTestReview(review) {
  if (!review) return false;
  const identity = `${review.username || ''} ${review.userEmail || ''} ${review.email || ''}`.trim();
  return TEST_IDENTITY_PATTERN.test(identity);
}

export function filterPublicReviews(reviews) {
  if (!Array.isArray(reviews)) return [];
  return reviews.filter((review) => !isTestReview(review));
}
