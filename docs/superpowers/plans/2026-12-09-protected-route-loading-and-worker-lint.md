# Protected Route Loading and Worker Lint Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep protected routes pending until auth restoration finishes, and make the targeted Worker file lint clean without disabling rules.

**Architecture:** `RequireRoles` will consume the existing AuthContext and defer its access decision while `loading` is true. The provider will start loading before the first render, and a small pure access-state helper will make the route decision testable. Worker cleanup will remove unused locals and scope the actual `WebSocketPair` runtime global in ESLint configuration.

**Tech Stack:** React, React Router, Node.js built-in test runner, ESLint flat config, Cloudflare Workers.

**Spec:** `docs/superpowers/specs/2026-12-09-protected-route-loading-and-worker-lint-design.md`

## Global Constraints

- Keep public routes usable during authentication restoration.
- Do not change authentication, cookie, token, or API authorization behavior.
- Do not suppress ESLint rules or broaden unrelated Worker lint scope.
- Preserve unrelated existing worktree changes.

## Review Focus

- No cached user with a valid refresh cookie: protected route waits for restoration rather than redirecting to login.
- Cached privileged user with restoration pending: protected content remains hidden until validation completes.
- No valid session after restoration: protected route redirects to `/login`.
- Authenticated user with a disallowed role: route redirects to `/`.
- Worker lint recognizes `WebSocketPair` as a readonly runtime global without disabling `no-undef`.

---

### Task 1: Gate Protected Routes on Auth Restoration

**Files:**
- Create: `src/components/RequireRoles.jsx`
- Include in commit: `docs/superpowers/specs/2026-12-09-protected-route-loading-and-worker-lint-design.md`, `docs/superpowers/plans/2026-12-09-protected-route-loading-and-worker-lint.md`
- Modify: `src/utils/auth.js`
- Modify: `src/utils/auth.test.js`
- Modify: `src/hooks/useAuth.jsx`
- Modify: `src/App.jsx`

**Interfaces:**
- Produces `getProtectedRouteState(user, loading, allowedRoles)`, returning one of `loading`, `unauthenticated`, `forbidden`, or `authorized`.
- Produces a `RequireRoles` component that consumes the existing `useAuth()` context value `{ user, loading }`.

- [ ] **Step 1: Write failing access-state tests**

Add tests for `getProtectedRouteState` covering:
- loading with no user returns `loading`;
- loading with a cached admin user returns `loading`;
- settled with no user returns `unauthenticated`;
- settled with an unlisted role returns `forbidden`;
- settled with an allowed role (case-insensitive) returns `authorized`;
- settled with a user and no role restriction returns `authorized`.

Use a namespace import for `src/utils/auth.js`; assert the helper export exists before exercising it so RED is an assertion failure, not an ESM import error.

- [ ] **Step 2: Run the tests and verify the missing helper failure**

Run: `node --test src/utils/auth.test.js`
Expected: the new access-state test fails because `getProtectedRouteState` is not implemented.

- [ ] **Step 3: Implement the access-state helper and route gate**

Implement `getProtectedRouteState(user, loading, allowedRoles)` in `src/utils/auth.js`. Set the initial `AuthProvider.loading` state to `true`. Extract `RequireRoles` from `src/App.jsx` into `src/components/RequireRoles.jsx`, use `useAuth()` and the helper there, and import it in `App.jsx`. While loading, render an accessible `role="status"` message instead of redirecting or rendering children.

- [ ] **Step 4: Verify route decisions and session behavior**

Run: `node --test src/utils/auth.test.js src/utils/authBootstrap.test.js`
Expected: all tests pass. Also verify in an isolated local browser harness that mounts the real `AuthProvider` and extracted `RequireRoles`: an uncached valid teacher session renders protected content only after restoration; a missing/invalid session reaches `/login`; a stale cached role remains hidden while loading; public `/` remains available. The isolated harness avoids unrelated parse errors in existing teacher components.

- [ ] **Step 5: Commit the route-gate task**

Stage only the Task 1 files and commit with `fix: wait for auth restoration on protected routes`.

### Task 2: Resolve Worker File Lint Findings

**Files:**
- Modify: `worker/index.js`
- Modify: `eslint.config.js`

**Interfaces:**
- Consumes the existing `isTeacherOfCourse` authorization helper and Worker runtime.
- Adds a readonly ESLint global for `WebSocketPair` scoped to `worker/**/*.js`.

- [ ] **Step 1: Reproduce the targeted lint failures**

Run: `npx eslint --no-ignore worker/index.js`
Expected: the current three findings (`q` unused, `role` unused, and `WebSocketPair` undefined).

- [ ] **Step 2: Remove the unused locals and declare the Worker global**

Remove the unused `q` assignment in the quiz-answer insertion loop and the unused `role` assignment in `handleApiReviewResponse`. Add `WebSocketPair: 'readonly'` to the Worker-scoped ESLint globals; do not disable `no-undef`.

- [ ] **Step 3: Verify lint and syntax**

Run: `npx eslint --no-ignore worker/index.js && node --check worker/index.js`
Expected: both commands exit successfully with no lint errors.

- [ ] **Step 4: Run focused regression tests**

Run: `node --test src/utils/auth.test.js src/utils/authBootstrap.test.js worker/tests/auth.test.js`
Expected: all tests pass.

- [ ] **Step 5: Commit the Worker lint task**

Stage only `worker/index.js` and `eslint.config.js`, then commit with `fix: lint Cloudflare Worker runtime globals`.
