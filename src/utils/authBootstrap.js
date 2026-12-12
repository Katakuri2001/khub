export async function restoreSession(token, refreshAccessToken, validateSession) {
  const resolvedToken = token || (await refreshAccessToken());
  if (!resolvedToken) return null;
  return validateSession(resolvedToken);
}
