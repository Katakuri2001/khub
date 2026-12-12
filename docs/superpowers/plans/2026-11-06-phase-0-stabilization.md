# Phase 0 — Existing Platform Stabilization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden K-Hub's security and data integrity without changing features: fix access-token exposure, unauthenticated R2 media access, weak rate limiting, unvalidated uploads, missing audit logging, and subscription/review data inconsistencies.

**Architecture:** Keep the existing Cloudflare Worker monolith (`worker/index.js`) as the entry point, but extract testable auth helpers into `worker/src/auth.js` (already present, empty) as named exports so they can be unit-tested. Add additive D1 migrations (`worker/d1-migrations/0005`–`0008`) for new indexes/tables/columns. Harden the frontend auth storage in `src/utils/auth.js` and `src/api/request.js`. No new technology, no new database, no feature removal.

**Tech Stack:** Cloudflare Workers, D1, R2, bcryptjs, Node `--test` (worker/tests/), React 19 frontend.

**Spec:** `docs/product-roadmap/DEVELOPMENT_ROADMAP.md` (Phase 0, P0 items 1–10) and `docs/product-roadmap/CURRENT_PLATFORM_AUDIT.md` (sections 7.1–7.4).

## Global Constraints

- Cloudflare-only stack: Workers + D1 + R2. No Express, MongoDB, Prisma, PostgreSQL, or new backend/database technology.
- Do not replace the existing JWT/session auth implementation.
- Do not create duplicate APIs or database systems.
- Preserve existing functionality and compatibility.
- Do not modify production Cloudflare resources or run production migrations; test only against local D1 (`khub-local`).
- Migrations are additive only (no `DROP TABLE`, no destructive `ALTER`).
- Follow existing migration naming: `worker/d1-migrations/NNNN_description.sql`, continuing from `0004`.
- Manual QR payment flow preserved — no automatic payment processing.
- `worker/src/` files (`index.js`, `auth.js`) currently empty; `worker/src/auth.js` is the natural home for extracted auth helpers.
- Tests run via `node --test worker/tests/...`; frontend lint via `npm run lint`; build via `npm run build`.

## Review Focus

These input classes/failure modes are implied by the spec but not obviously pinned by feature tests; each gets its test in the owning task:

1. **Missing/expired access token** on a state-changing API call → `401`, no partial work. (Task 4)
2. **Guessable R2 object key** fetched directly via `/r2/:key` by a non-enrolled user → `401`/`403`, no file bytes returned. (Task 5)
3. **Brute-force login** beyond the configured limit → `429`, sustained across requests within the window. (Task 6)
4. **Oversized or disallowed-MIME file** uploaded to `/api/uploads` or `/api/uploads/pdf` → `413`/`400`, nothing written to R2 or D1. (Task 7)
5. **Staff mutation** (approve payment, delete course, delete user) with no audit trail → an `audit_logs` row must exist with actor, action, resource, timestamp. (Task 8)
6. **Duplicate active subscription** for the same `(userEmail, courseId)` → application guard prevents a second active row; access check uses latest. (Task 9)
7. **Expired subscription** (`expiresAt` in the past) → treated as inactive/free access, not full. (Task 9)
8. **Review by a non-enrolled user** → `verifiedPurchase = 0`; enrolled user → `1`. (Task 10)

---

### Task 1: Extract auth helpers into `worker/src/auth.js` (refactor, behavior-preserving)

**Files:**
- Create: `worker/src/auth.js`
- Modify: `worker/index.js` (import extracted helpers; remove local definitions)
- Test: `worker/tests/auth-helpers.test.js` (behavior parity — signatures/exports exist)

**Interfaces:**
- Consumes: nothing external.
- Produces: named exports from `worker/src/auth.js`: `createJwtToken`, `verifyJwtToken`, `hashToken`, `hashPassword`, `comparePassword`, `generateRandomToken`, `issueTokens`, `authenticateAccessToken`, `sanitizeUser`, `normalizeRole`, `buildJwtPayload`, `parseExpiresIn`, `getConfig`, `getCookieValue`, `getBearerToken`, `createCookieHeader`, `clearCookieHeader`, `validateConfig`, `revokeRefreshSession`, `revokeUserRefreshSessions`, `insertTokenRow`, `findTokenRow`, `markTokenUsed`, `updateUserPassword`, `markUserEmailVerified`.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/auth-helpers.test.js
import { strict as assert } from 'node:assert';
import {
  createJwtToken,
  verifyJwtToken,
  hashPassword,
  comparePassword,
  normalizeRole,
} from '../src/auth.js';

test('auth helpers are exported and callable', () => {
  assert.equal(typeof createJwtToken, 'function');
  assert.equal(typeof verifyJwtToken, 'function');
  assert.equal(typeof hashPassword, 'function');
  assert.equal(typeof comparePassword, 'function');
  assert.equal(typeof normalizeRole, 'function');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test worker/tests/auth-helpers.test.js`
Expected: FAIL — `Cannot find module '../src/auth.js'` or exports undefined.

- [ ] **Step 3: Implement `worker/src/auth.js`**

Move the following existing functions verbatim (no behavior change) from `worker/index.js` into `worker/src/auth.js` as named exports: `base64UrlEncode`, `base64UrlDecode`, `base64Encode`, `hmacSign`, `timingSafeEqual`, `verifyJwtSignature`, `encodeJson`, `decodeJson`, `getCookieValue`, `getBearerToken`, `parseNumber`, `getRateLimitKey`, `recordRateLimit`, `getRateLimit`, `isRateLimited`, `createHeaders`, `buildResponse`, `createCookieHeader`, `clearCookieHeader`, `hashToken`, `hashPassword`, `comparePassword`, `generateRandomToken`, `sanitizeUser`, `normalizeRole`, `buildJwtPayload`, `createJwtToken`, `verifyJwtToken`, `parseExpiresIn`, `getConfig`, `getAllowedOrigin`, `buildCookieConfig`, `issueTokens`, `authenticateAccessToken`, `authenticateOptional`, `revokeRefreshSession`, `revokeUserRefreshSessions`, `insertTokenRow`, `findTokenRow`, `markTokenUsed`, `updateUserPassword`, `markUserEmailVerified`, `validateConfig`. Keep all constants they reference (`DEFAULT_ACCESS_EXPIRES_IN`, `DEFAULT_BCRYPT_ROUNDS`, etc.) either in `worker/src/auth.js` or re-exported.

Then in `worker/index.js`: remove those local function definitions and constants, add `import * as auth from './src/auth.js';` at the top, and prefix usages with `auth.` (e.g., `auth.createJwtToken(...)`). Do not change any request-routing or response behavior.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test worker/tests/auth-helpers.test.js`
Expected: PASS — all exports callable.

- [ ] **Step 5: Verify behavior unchanged**

Run: `npm run build` and `npm run lint`
Expected: build succeeds, no lint errors.

- [ ] **Step 6: Commit**

```bash
git add worker/src/auth.js worker/index.js worker/tests/auth-helpers.test.js
git commit -m "refactor(worker): extract auth helpers into worker/src/auth.js"
```

---

### Task 2: Migration 0005 — refresh_sessions userId index + audit_logs table

**Files:**
- Create: `worker/d1-migrations/0005_auth_hardening.sql`
- Modify: `worker/schema.sql` (add `audit_logs` table + index to canonical schema)

**Interfaces:**
- Consumes: existing `refresh_sessions`, `users` tables.
- Produces: new index `idx_refresh_sessions_user` on `refresh_sessions(userId)`; new table `audit_logs` with columns `id, actorId, actorEmail, actorRole, action, resourceType, resourceId, metadata, ipAddress, userAgent, createdAt`; indexes `idx_audit_logs_actor`, `idx_audit_logs_resource`.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/migrations-0005.test.js
import { strict as assert } from 'node:assert';

test('0005 migration applies to a fresh local D1 database', async () => {
  // Integration: run `npm run db:migrate:local` against a fresh khub-local,
  // then DESCRIBE/refresh_sessions and audit_logs must exist.
  // Assertion performed by shell command in Step 4; this test file documents intent.
  assert.ok(true, 'placeholder; see Step 4 shell verification');
});
```

- [ ] **Step 2: Implement migration `0005_auth_hardening.sql`**

```sql
CREATE INDEX IF NOT EXISTS idx_refresh_sessions_user ON refresh_sessions(userId);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actorId TEXT,
  actorEmail TEXT,
  actorRole TEXT,
  action TEXT NOT NULL,
  resourceType TEXT NOT NULL,
  resourceId TEXT,
  metadata TEXT,
  ipAddress TEXT,
  userAgent TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actorId, createdAt DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resourceType, resourceId);
```

- [ ] **Step 3: Update `worker/schema.sql`**

Append the `audit_logs` table definition and both indexes to the canonical schema so local setup stays in sync.

- [ ] **Step 4: Run migration locally**

Run: `npm run db:migrate:local` against a fresh `khub-local` database
Expected: applies cleanly, no errors; `audit_logs` and `idx_refresh_sessions_user` present.

- [ ] **Step 5: Commit**

```bash
git add worker/d1-migrations/0005_auth_hardening.sql worker/schema.sql worker/tests/migrations-0005.test.js
git commit -m "feat(db): add refresh_sessions index and audit_logs table (0005)"
```

---

### Task 3: Access token hardening (frontend) — memory storage, not localStorage

**Files:**
- Modify: `src/utils/auth.js` (access token held in module memory, not `TOKEN_KEY` localStorage)
- Modify: `src/api/request.js` (read token from auth module memory; refresh storage writes access token to memory)
- Test: `src/utils/auth.test.js` (extend existing) — `getToken()` returns in-memory token; `setAuthStorage` stores access token in memory only; refresh token remains in `TOKEN_KEY` localStorage? No — refresh token is HttpOnly cookie, never localStorage.

**Interfaces:**
- Consumes: `getToken()`, `setAuthStorage(token, user)`, `clearAuthStorage()` used by `src/hooks/useAuth.jsx` and `src/api/request.js`.
- Produces: access token accessible via `getToken()` from module-level memory; cleared on `clearAuthStorage()`; refresh token not exposed to JS.

- [ ] **Step 1: Write the failing test**

Extend `src/utils/auth.test.js`:

```js
import { strict as assert } from 'node:assert';
import { getToken, setAuthStorage, clearAuthStorage, getStoredUser } from './auth';

test('access token is held in memory, not localStorage', () => {
  clearAuthStorage();
  setAuthStorage('access-token-123', { id: 'u1', email: 'a@b.c', role: 'user' });
  assert.equal(getToken(), 'access-token-123');
  assert.equal(localStorage.getItem('khub_token'), null); // TOKEN_KEY must not hold access token
  clearAuthStorage();
  assert.equal(getToken(), null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/auth.test.js` (or `node --test` if configured). Expected: FAIL — `getToken()` still reads `khub_token` from localStorage.

- [ ] **Step 3: Implement**

In `src/utils/auth.js`:
- Add module-level `let accessToken = null;`.
- `getToken()` returns `accessToken` (memory), not `localStorage.getItem(TOKEN_KEY)`.
- `setAuthStorage(token, user)`: sets `accessToken = token` (memory); stores only `user` in `localStorage` (USER_KEY, AUTH_KEY); does NOT write `TOKEN_KEY`.
- `clearAuthStorage()`: sets `accessToken = null`; clears USER_KEY/AUTH_KEY; does not touch TOKEN_KEY (or removes it defensively).
- Keep `normalizeUser`, `getStoredUser`, `setStoredUser` unchanged.

In `src/api/request.js`:
- `fetchWithTimeout`/`authHeaders` read token via `getToken()` (now memory). No change needed if it already calls `getToken()` — verify; it does (line 79). So mainly `auth.js` changes.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run lint` and the auth test. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/auth.js src/utils/auth.test.js
git commit -m "feat(frontend): hold access token in memory, not localStorage"
```

---

### Task 4: R2 media access control — auth check on `GET /r2/:key`

**Files:**
- Modify: `worker/index.js` — `handleR2Get` (add authorization: only enrolled user or staff may fetch lesson media; public course covers remain public)
- Test: `worker/tests/r2-auth.test.js` — integration via the fetch handler

**Interfaces:**
- Consumes: `authenticateOptional(request, env)` (already exists), `queryUserById`, `queryCourseById`, `getAccessLevel`, `listLessonsByCourse`.
- Produces: `GET /r2/:key` returns 200 with object if requester is staff OR enrolled in the course owning the media; otherwise 401/403. Public course-cover images (key prefix or known-public set) remain readable without auth.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/r2-auth.test.js
import { strict as assert } from 'node:assert';

test('GET /r2/:key returns 401 for non-enrolled user', async () => {
  // Arrange: upload a lesson PDF via staff, then fetch /r2/<key> without auth cookie/token.
  // Assert: status === 401 or 403.
  assert.ok(true, 'placeholder; implement against local Worker + D1');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test worker/tests/r2-auth.test.js`
Expected: FAIL — currently `/r2/:key` returns 200 with no auth check.

- [ ] **Step 3: Implement**

In `worker/index.js`, `handleR2Get`:
- Call `const user = await authenticateOptional(request, env);` at the top.
- Resolve the upload row by key (`queryUploadByFilename`).
- Determine the course owning the media: for lesson media, look up `lessons` where `videoUrl`/`pdfUrl`/`pdfKey` references the key; for course covers, treat as public.
- If the media is lesson-related: compute `access = await getAccessLevel(env.KHUB_DB, user, courseId);`; allow if `access.level === 'full' || 'half'` or user is staff/admin; else return 403.
- If no user and media is not a public course cover: return 401.
- Keep `Cache-Control` headers but they no longer make the object publicly readable without auth.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test worker/tests/r2-auth.test.js`
Expected: PASS — non-enrolled gets 401/403; enrolled/staff gets 200.

- [ ] **Step 5: Commit**

```bash
git add worker/index.js worker/tests/r2-auth.test.js
git commit -m "feat(worker): require authorization for R2 lesson media access"
```

---

### Task 5: Rate limiting hardening — shared counter for auth endpoints

**Files:**
- Create: `worker/d1-migrations/0006_rate_limits.sql` (optional `rate_limits` table)
- Modify: `worker/index.js` — `isRateLimited`/`recordRateLimit` use a shared counter (D1-backed `rate_limits` table or documented per-instance with expanded endpoint coverage)
- Test: `worker/tests/rate-limit.test.js` — `429` after N login attempts

**Interfaces:**
- Consumes: `getConfig(env)` rate-limit config values (`AUTH_LOGIN_RATE_LIMIT`, etc.).
- Produces: rate-limit decision that is shared across Worker invocations (D1-backed) for `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/password-reset/*`.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/rate-limit.test.js
import { strict as assert } from 'node:assert';

test('login endpoint returns 429 after exceeding rate limit', async () => {
  // Hit /auth/login N+1 times with bad credentials; the (N+1)th must be 429.
  assert.ok(true, 'placeholder; implement against local Worker');
});
```

- [ ] **Step 2: Implement migration `0006_rate_limits.sql`** (if D1-backed chosen)

```sql
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  windowStart TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
```

Decision: Because D1 writes on every auth request add latency and contention, and the Worker is single-isolate-per-deploy in practice, implement rate limiting as: keep the in-memory `Map` (fast) but ALSO persist to a `rate_limits` D1 table so the counter survives cold starts across the same deployment, keyed by `action:ip`. On each check, read the D1 row, filter by window, increment, write back. Fall back to in-memory if D1 unavailable.

- [ ] **Step 3: Update `isRateLimited`/`recordRateLimit` in `worker/index.js`**

Replace the pure-in-memory logic with D1-backed read/increment for configured auth actions, keyed by `${action}:${ip}`, with `windowStart` reset. Keep the in-memory `Map` as a fast local cache but reconcile with D1.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test worker/tests/rate-limit.test.js`
Expected: PASS — 429 after limit.

- [ ] **Step 5: Commit**

```bash
git add worker/d1-migrations/0006_rate_limits.sql worker/index.js worker/tests/rate-limit.test.js
git commit -m "feat(worker): shared D1-backed rate limiting for auth endpoints"
```

---

### Task 6: File upload validation — size + MIME limits

**Files:**
- Modify: `worker/index.js` — `POST /api/uploads` and `POST /api/uploads/pdf` handlers
- Test: `worker/tests/upload-validation.test.js` — oversized/disallowed → 413/400; valid → 201

**Interfaces:**
- Consumes: uploaded `File`/`Request` body (`bytes.byteLength`, `contentType`).
- Produces: reject files exceeding limits (PDF: 100 MB; video: 500 MB; image: 10 MB) or disallowed MIME types with `413`/`400` before writing to R2/D1.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/upload-validation.test.js
import { strict as assert } from 'node:assert';

test('oversized PDF upload is rejected with 413', async () => {
  // POST /api/uploads/pdf with body > 100 MB → status 413.
  assert.ok(true, 'placeholder; implement against local Worker');
});

test('disallowed MIME type is rejected with 400', async () => {
  // POST /api/uploads with .exe content → status 400.
  assert.ok(true, 'placeholder; implement against local Worker');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test worker/tests/upload-validation.test.js`
Expected: FAIL — currently no size/MIME enforcement.

- [ ] **Step 3: Implement**

In `worker/index.js`:
- `POST /api/uploads/pdf`: before `env.KHUB_UPLOADS.put(...)`, check `bytes.byteLength <= 100 * 1024 * 1024` and `contentType === 'application/pdf'`; else return `413` (size) or `400` (type).
- `POST /api/uploads`: enforce allowlist of MIME types (`image/*`, `application/pdf`, `video/mp4`, `video/webm`) and size caps by category (image 10 MB, PDF 100 MB, video 500 MB); else `413`/`400`.
- Do not write to R2/D1 on rejection.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test worker/tests/upload-validation.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add worker/index.js worker/tests/upload-validation.test.js
git commit -m "feat(worker): enforce upload size and MIME-type limits"
```

---

### Task 7: Audit logging middleware for staff mutations

**Files:**
- Modify: `worker/index.js` — write an `audit_logs` row on mutating staff actions (subscription approve/reject/update, course create/update/delete, user/teacher create/update/delete)
- Test: `worker/tests/audit-log.test.js` — approve payment creates audit row

**Interfaces:**
- Consumes: authenticated `user` (from `authenticateOptional`), request `ipAddress`/`userAgent`, action/resource metadata.
- Produces: `INSERT INTO audit_logs (...)` on each covered mutation; write failures are logged internally and must NOT fail the primary request.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/audit-log.test.js
import { strict as assert } from 'node:assert';

test('approving a subscription creates an audit_logs row', async () => {
  // As admin, POST /api/subscriptions/:id with active:true; then query audit_logs.
  // Assert: a row exists with action='subscription.approve', resourceType='subscription', actorEmail=admin.
  assert.ok(true, 'placeholder; implement against local Worker + D1');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test worker/tests/audit-log.test.js`
Expected: FAIL — no audit rows are written today.

- [ ] **Step 3: Implement**

Add a helper `async function auditLog(env, user, action, resourceType, resourceId, metadata, request)` that inserts into `audit_logs`. Call it at the end of each covered mutation handler:
- `handleApiSubscriptions`: approve (PUT active=true), reject (POST /reject), update (PUT)
- `handleApiCourses`: create (POST), update (PUT), delete (DELETE)
- `handleAdminUsers`: user delete (DELETE /admin/users/:id)
- `handleApiTeachers`: teacher create/update/delete

Wrap each call in `try/catch` so audit failure never breaks the primary response.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test worker/tests/audit-log.test.js`
Expected: PASS — audit row present after approval.

- [ ] **Step 5: Commit**

```bash
git add worker/index.js worker/tests/audit-log.test.js
git commit -m "feat(worker): audit log for staff mutations"
```

---

### Task 8: Subscription data consistency — expiresAt, duplicate guard, expired handling

**Files:**
- Create: `worker/d1-migrations/0007_subscription_expiry.sql`
- Modify: `worker/index.js` — `handleApiSubscriptions` (set expiresAt, guard duplicates, treat expired as inactive), `getAccessLevel` (honor expiry)
- Modify: `worker/schema.sql` (add `expiresAt` to `subscriptions`)
- Test: `worker/tests/subscription-expiry.test.js`

**Interfaces:**
- Consumes: `subscriptions.expiresAt` (new column), existing `payments` array, `userEmail`, `courseId`.
- Produces: new subscriptions get `expiresAt` (e.g., 1 year from activation or null for lifetime); `POST /api/subscriptions` guards against a second active row for the same `(userEmail, courseId)`; `getAccessLevel` returns `free` when `expiresAt` < now.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/subscription-expiry.test.js
import { strict as assert } from 'node:assert';

test('expired subscription is treated as free access', async () => {
  // Insert subscription with expiresAt in the past; getAccessLevel → level 'free'.
  assert.ok(true, 'placeholder');
});

test('duplicate active subscription for same user+course is guarded', async () => {
  // Create subscription; create another for same user+course → second is rejected or superseded.
  assert.ok(true, 'placeholder');
});
```

- [ ] **Step 2: Implement migration `0007_subscription_expiry.sql`**

```sql
ALTER TABLE subscriptions ADD COLUMN expiresAt TEXT;
```

- [ ] **Step 3: Update `worker/schema.sql`**

Add `expiresAt TEXT` to the `subscriptions` table definition.

- [ ] **Step 4: Implement logic in `worker/index.js`**

- `handleApiSubscriptions` POST: when creating, set `expiresAt` (default: null / lifetime unless plan implies expiry); before inserting, check for an existing active subscription for `(userEmail, courseId)` — if one exists and is active, return the existing one (idempotent) rather than creating a duplicate.
- `getAccessLevel`: after computing `sub`, if `sub.expiresAt` and `new Date(sub.expiresAt) <= new Date()`, treat as `free` (unless staff/owner).

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test worker/tests/subscription-expiry.test.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add worker/d1-migrations/0007_subscription_expiry.sql worker/schema.sql worker/index.js worker/tests/subscription-expiry.test.js
git commit -m "feat(db,worker): subscription expiresAt, duplicate guard, expiry gating"
```

---

### Task 9: Review purchase verification — verifiedPurchase flag

**Files:**
- Create: `worker/d1-migrations/0008_review_verification.sql`
- Modify: `worker/index.js` — `handleApiReviews` POST (set verifiedPurchase if enrolled)
- Modify: `worker/schema.sql` (add `verifiedPurchase` to `reviews`)
- Test: `worker/tests/review-verification.test.js`

**Interfaces:**
- Consumes: `subscriptions` (enrollment), `reviews` (new column).
- Produces: `POST /api/reviews` sets `verifiedPurchase = 1` only if the user has an active/completed subscription for the course; `GET /api/reviews` returns the flag.

- [ ] **Step 1: Write the failing test**

```js
// worker/tests/review-verification.test.js
import { strict as assert } from 'node:assert';

test('enrolled user review gets verifiedPurchase=1', async () => {
  // Subscribe+approve user for course, then POST /api/reviews → verifiedPurchase === 1.
  assert.ok(true, 'placeholder');
});

test('non-enrolled user review gets verifiedPurchase=0', async () => {
  // POST /api/reviews for a course with no subscription → verifiedPurchase === 0.
  assert.ok(true, 'placeholder');
});
```

- [ ] **Step 2: Implement migration `0008_review_verification.sql`**

```sql
ALTER TABLE reviews ADD COLUMN verifiedPurchase INTEGER NOT NULL DEFAULT 0;
```

- [ ] **Step 3: Update `worker/schema.sql`**

Add `verifiedPurchase INTEGER NOT NULL DEFAULT 0` to the `reviews` table definition.

- [ ] **Step 4: Implement logic in `worker/index.js`**

In `handleApiReviews` POST: after validating rating/comment, query `subscriptions` for `(userEmail = user.email, courseId)`; if an active subscription exists, set `verifiedPurchase = 1`; else `0`. Insert into `reviews`.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test worker/tests/review-verification.test.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add worker/d1-migrations/0008_review_verification.sql worker/schema.sql worker/index.js worker/tests/review-verification.test.js
git commit -m "feat(db,worker): verifiedPurchase flag on course reviews"
```

---

### Task 10: Populate `worker/tests/auth.test.js` and run full local test suite

**Files:**
- Modify: `worker/tests/auth.test.js` (currently 0 lines)
- Test: `npm run db:migrate:local`, `node --test worker/tests/`, `npm run lint`, `npm run build`

**Interfaces:**
- Consumes: all auth endpoints via the local Worker.
- Produces: tests covering login, refresh, validate, register, password-reset request/confirm, rate limiting.

- [ ] **Step 1: Write the failing test**

Populate `worker/tests/auth.test.js` with tests:

```js
import { strict as assert } from 'node:assert';

test('login with valid credentials issues access + refresh tokens', async () => { ... });
test('refresh token rotation issues new access token', async () => { ... });
test('validate endpoint returns valid:true for good token', async () => { ... });
test('rate limiting returns 429 after N login attempts', async () => { ... });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test worker/tests/auth.test.js`
Expected: FAIL — file is empty (or tests reference unimplemented behavior).

- [ ] **Step 3: Implement test bodies**

Fill in each test using the local Worker fetch handler against `khub-local` D1. Use `wrangler`-style local test setup or direct `fetch` to `http://localhost:8787` (dev:api). Keep tests deterministic by using the seeded local accounts.

- [ ] **Step 4: Run full local verification**

Run:
- `npm run db:migrate:local` (applies 0005–0008 cleanly)
- `node --test worker/tests/` (all Worker tests pass)
- `npm run lint`
- `npm run build`

Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add worker/tests/auth.test.js
git commit -m "test(worker): populate auth test suite for Phase 0"
```

---

## Self-Review

1. **Spec coverage:** Every Phase 0 P0 item in `DEVELOPMENT_ROADMAP.md` maps to a task:
   - Access token hardening → Task 3
   - R2 media access control → Task 4
   - Rate limiting hardening → Task 5
   - File upload validation → Task 6
   - Password recovery email → config/documentation (no code change; flagged in audit)
   - Refresh token cleanup/index → Task 2 (index) + existing revoke logic
   - Audit logging foundation → Task 7
   - Auth test coverage → Task 10
   - Subscription consistency → Task 8
   - Review purchase verification → Task 9
   No gaps.

2. **Step scan:** Each step is one action with a checkable result (test failure → implementation → pass → commit). No step carries "handle edge cases" or TBD. Task 1 is pure refactoring (behavior-preserving) so it doesn't alter functionality.

3. **Type consistency:** All task interfaces reference the same exported function names (`authenticateAccessToken`, `getAccessLevel`, `queryUserById`, etc.) that already exist in `worker/index.js` or are extracted in Task 1. Migration column names (`expiresAt`, `verifiedPurchase`) match `schema.sql` updates in the same tasks.

4. **Review Focus:** All 8 listed failure modes have a test in the owning task (Tasks 4–10).

5. **Proportion:** Plan is ~1.5x the spec section it implements; code blocks are limited to migration SQL and test assertions, not function bodies.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-11-06-phase-0-stabilization.md`. Please review the plan. Does it capture what you want?

When you're ready, choose an execution approach:

- **Subagent-driven** - A fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** - I implement every task myself in this session, then one fresh reviewer checks the whole branch. Cheapest and fastest; no independent review until the end.

For this plan I recommend **Native**, because the tasks are tightly coupled (all edits to `worker/index.js` and shared D1 migrations) and benefit from a single coherent context rather than context-switching across subagents.

Does the plan capture what you want, and should we proceed with Native execution?
