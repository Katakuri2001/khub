# Reloaded Login Session Restoration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore an authenticated K-Hub session after a browser reload by refreshing the memory-only access token from the existing HttpOnly refresh cookie before validating the session.

**Architecture:** Extract the small session-bootstrap decision into a dependency-injected helper that is testable with the built-in Node test runner. The auth provider will pass its current token, the existing `refreshAccessToken()` helper, and `validateSession`; valid results continue through the existing user and role state handling.

**Tech Stack:** React, JavaScript ES modules, Node.js built-in test runner.

**Spec:** [2026-12-09-fixing-login-cors-session-design.md](../specs/2026-12-09-fixing-login-cors-session-design.md)

## Global Constraints

- Keep the refresh token HttpOnly and the access token memory-only.
- Reuse the existing `refreshAccessToken()` and `validateSession()` functions.
- Preserve current signed-out behavior and role-based routing.
- Do not add dependencies solely for this change.
- Do not deploy or use production account credentials.

## Review Focus

- A current in-memory token should be validated without refreshing — pin with the existing-token bootstrap test.
- A missing in-memory token with a valid refresh cookie should refresh before validation — pin with the refresh-then-validate bootstrap test and local reload flow.
- A missing or invalid refresh cookie must not validate an absent token — pin with the refresh-unavailable test and local signed-out flow.
- A validation failure after refresh must clear stale auth state — verify with the local reload flow using an invalidated test session.
- Session restoration must preserve the correct role and protected access — verify the local reload flow with a synthetic role-specific account.

---

### Task 1: Restore and test sessions during auth bootstrap

**Files:**
- Create: `src/utils/authBootstrap.js`
- Create: `src/utils/authBootstrap.test.js`
- Modify: `src/hooks/useAuth.jsx`
- Reference: `src/api/request.js` — existing `refreshAccessToken()`
- Reference: `src/api/authApi.js` — existing `validateSession(token)`
- Reference: `docs/superpowers/plans/2026-12-09-rbac-login-deployment-qa.md` — local synthetic-account test procedure

**Interfaces:**
- Consumes: `getToken(): string | null`, `refreshAccessToken(): Promise<string | null>`, and `validateSession(token): Promise<object>`.
- Produces: `restoreSession(token, refreshAccessToken, validateSession): Promise<object | null>`. It validates the supplied token when present; otherwise it refreshes first, validates the refreshed token, and returns `null` if no token is available.

- [ ] **Step 1: Write focused failing tests for the bootstrap helper**

In `src/utils/authBootstrap.test.js`, add tests named:

1. `restoreSession validates an existing token without refreshing` — assert the refresh callback is not called and validation receives the original token.
2. `restoreSession refreshes before validating when the token is missing` — assert refresh runs before validation and validation receives the refreshed token.
3. `restoreSession returns null when refresh has no token` — assert validation is not called and the helper returns `null`.

- [ ] **Step 2: Run the tests and verify they fail before implementation**

Run: `node --test src/utils/authBootstrap.test.js`

Expected: FAIL because `src/utils/authBootstrap.js` and `restoreSession` do not yet exist.

- [ ] **Step 3: Implement the pure bootstrap helper**

Implement `restoreSession(token, refreshAccessToken, validateSession)` in `src/utils/authBootstrap.js`. Use the supplied token when truthy; otherwise await the refresh callback. Return `null` if no token is available; otherwise return the result of `validateSession(resolvedToken)`.

- [ ] **Step 4: Run the helper tests and verify they pass**

Run: `node --test src/utils/authBootstrap.test.js`

Expected: all three tests pass.

- [ ] **Step 5: Wire auth-provider initialization through the tested helper**

In `src/hooks/useAuth.jsx`, import `refreshAccessToken` and `restoreSession`. Replace the direct `validateSession(getToken())` bootstrap call with `restoreSession(getToken(), refreshAccessToken, validateSession)`. Preserve the existing valid-user handling and stale-auth clearing for invalid or missing results.

- [ ] **Step 6: Run focused unit and syntax checks**

Run: `node --test src/utils/authBootstrap.test.js src/utils/auth.test.js`

Expected: all tests pass.

Run: `npx eslint src/hooks/useAuth.jsx src/utils/authBootstrap.js src/utils/authBootstrap.test.js`

Expected: exit code `0`.

- [ ] **Step 7: Verify the full reload flow locally**

Using the local synthetic account procedure in the QA plan, sign in through the UI, reload the role-appropriate page, and verify the user remains signed in and a protected request succeeds. Then invalidate or remove the local refresh session, reload, and verify the app reaches the signed-out state without retaining stale privileged access. Do not use a production identity.

- [ ] **Step 8: Commit only this task’s files**

```bash
git add src/utils/authBootstrap.js src/utils/authBootstrap.test.js src/hooks/useAuth.jsx
git commit -m "fix: restore auth session after reload" \
  -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```
