# K-Hub Login and RBAC Deployment QA Plan

> **For agentic workers:** Execute this plan task by task. It is a diagnostic/QA plan; do not modify product code, commit, push, or deploy unless a separate approved fix plan is created.

**Goal:** Identify whether the login/RBAC failure is in the local app/API or in the deployed Pages-to-Worker path by testing local behavior first and comparing the deployed path second.

**Architecture:** Use the existing local Wrangler Worker and isolated D1 fixtures to verify login, role redirects, and representative authorized/denied API requests. Then inspect the deployed static Pages frontend and separate Worker API, and attempt hosted authentication only with a dedicated test identity whose credentials the user supplies; do not use client accounts.

**Tech Stack:** React/Vite, React Router, Cloudflare Pages, Cloudflare Workers, D1, Node's built-in test runner, integrated browser.

**Spec:** `docs/superpowers/specs/2026-12-09-rbac-login-deployment-qa-design.md`

## Global Constraints

- Preserve the current branch, its 25 local-only commits, and all pre-existing uncommitted changes.
- Keep all local D1 operations in Wrangler `--local` mode.
- Do not push, merge, deploy, apply remote migrations, or modify application code as part of diagnosis.
- Never use client credentials or expose passwords, tokens, cookies, or personal data in output.
- Do not create or promote production accounts; if hosted login needs credentials, pause and request a dedicated test identity from the user.
- A production login may write a rate-limit record and refresh session; perform it only with the dedicated identity.
- If the Pages/Worker URLs remain inaccessible from this environment, report the network boundary as unverified, not as a confirmed production outage.

## Review Focus

- Browser login succeeds at the Worker but the frontend rejects the response or loses the session: compare response shape, access token storage, cookies, and refresh behavior.
- Role aliases (`sub-admin`/`subadmin`, `roleName`, or `roles[]`) route differently in the frontend and Worker.
- A user is redirected away from a protected frontend route while a direct API request still succeeds, or vice versa.
- Teacher access is not scoped to the teacher's own course, or a sub-admin receives an unintended admin-only capability.
- Cross-origin requests fail despite a healthy Worker because CORS origin, credentials, cookie attributes, or the compiled API URL differ from local configuration.

---

### Task 1: Establish local login and RBAC baseline

**Files/resources:**
- Read: `src/pages/Login.jsx`, `src/App.jsx`, `src/config.js`, `src/api/authApi.js`, `src/api/request.js`
- Read: `worker/index.js`, `worker/src/auth.js`
- Test: `worker/tests/auth.test.js`, `worker/tests/auth-helpers.test.js`, `worker/tests/teacher-auth.test.js`, `worker/tests/r2-auth.test.js`
- Local state: `.wrangler/state/`, `.local-test-credentials.json`, `.env.local`, `.dev.vars.local` (never print credential contents)

**Interfaces:**
- Login endpoint: `POST /auth/login` returns an access token and sanitized user; refresh token is an HttpOnly cookie.
- Frontend role destinations: `admin`/`subadmin` → `/admin`; `teacher` → `/teacher`; learner → `/`.
- Frontend route guards use `RequireRoles` in `src/App.jsx`; Worker authorization is authoritative for API access.

- [ ] Confirm the checkout still has the expected branch and record `git status --short`; do not stage or alter existing changes.
- [ ] Inspect ignored local config presence and verify Worker commands explicitly use `--env local --local`; do not display secret values.
- [ ] If local fixtures are missing, run `npm run db:setup:local` with output redirected to a temporary file so generated credentials are not emitted. Preserve/restore any pre-existing ignored local config changed by setup.
- [ ] Run focused auth and RBAC tests:

  Run: `node --test worker/tests/auth.test.js worker/tests/auth-helpers.test.js worker/tests/teacher-auth.test.js worker/tests/r2-auth.test.js`

  Expected: all selected tests pass; teacher-own-resource access succeeds, cross-teacher access is denied, and unauthenticated staff API access is denied.

- [ ] Start the local Worker and frontend, then exercise the login form with local synthetic identities only. Check admin, teacher, and learner destinations; check bad credentials show an error without persisting an authenticated user.
- [ ] Directly navigate to protected frontend pages and representative API routes using each local role. Verify anonymous 401/login redirect, role-denied 403/redirect, and role-permitted success. Add a local sub-admin fixture only if the existing setup/tests do not cover that role.
- [ ] Stop both local servers and remove only temporary diagnostic output. Restore any ignored local config changed during setup.

### Task 2: Inspect deployed Pages-to-Worker boundary without credentials

**Files/resources:**
- Read: `.github/workflows/frontend-deploy.yml`, `.github/workflows/backend-deploy.yml`, `wrangler.toml`, `src/config.js`
- Deployed resources: Cloudflare Pages frontend and configured `workers.dev` API

**Interfaces:**
- Pages deploys the built `dist/` static frontend.
- The Worker is separately deployed and serves `/auth/*` and `/api/*`.
- The frontend build config supplies the Worker API origin.

- [ ] Open the deployed Pages site and record whether the SPA loads, its final URL, and any browser console or asset-loading errors.
- [ ] Inspect the deployed frontend's configured API origin without exposing user data.
- [ ] Check the Worker `/health` endpoint and an `OPTIONS /auth/login` preflight using the deployed Pages origin. Do not submit a password or login payload in this task.
- [ ] Compare observed headers and API target with `wrangler.toml`, `src/config.js`, and both deployment workflows.
- [ ] If access fails, record the exact stage and sanitized error. Retry through the integrated browser once; do not infer service outage from a local `curl` connection reset.

### Task 3: Test hosted login with a dedicated identity and compare

**Resources:**
- Deployed Pages site and Worker API
- A user-supplied dedicated test account only; no client or staff account

**Interfaces:**
- Use the same `POST /auth/login` flow and role redirects as Task 1.
- Never place credentials in source files, command-line arguments, logs, or the final report.

- [ ] Before any hosted authenticated request, confirm the dedicated account's role and receive its credentials through an approved secure input method. If credentials are unavailable, stop after Task 2 and report hosted authentication as blocked.
- [ ] Submit a single valid login through the deployed browser UI. Record only status, sanitized response shape, cookie attributes, resulting role destination, and any console/network error. Do not retain token/cookie values.
- [ ] Check the dedicated learner's expected access to learner pages and denial from staff pages. Do not attempt privileged production role impersonation or account changes.
- [ ] Compare local and hosted results boundary-by-boundary: Pages load/build target, CORS preflight, login response, browser cookie/token handling, role redirect, and protected API status.
- [ ] If authentication fails, preserve the failure evidence and stop before retries that may trigger rate limits. Do not change production configuration or code.

### Task 4: Report diagnosis and next approved action

- [ ] Report the 25 unpushed commit list only if it differs from the preflight inventory; report existing working-tree changes as preserved.
- [ ] Summarize local test counts and the role matrix, plus deployed reachability and hosted login outcome where testable.
- [ ] Identify the first boundary where local and deployed behavior diverged, or state precisely what remained unverified.
- [ ] Propose a separate minimal fix plan only if evidence identifies a code/config change; wait for approval before editing or deployment.
