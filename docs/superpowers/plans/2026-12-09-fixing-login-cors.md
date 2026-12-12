# Deployed Login CORS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow browser authentication from K-Hub’s canonical production site without weakening the Worker’s exact-origin CORS policy.

**Architecture:** Keep the existing Worker CORS implementation and configure it with the canonical site plus only verified Pages origins. Align `FRONTEND_URL` and the example environment configuration with the canonical site so Worker-generated frontend links use the same domain.

**Tech Stack:** Cloudflare Workers, Wrangler TOML, Node.js built-in test runner.

**Spec:** [2026-12-09-fixing-login-cors-session-design.md](../specs/2026-12-09-fixing-login-cors-session-design.md)

## Global Constraints

- Allow only exact, verified frontend origins; do not use a wildcard.
- Set `FRONTEND_URL` to `https://knowledgehubmm.com`.
- Keep the refresh token HttpOnly and the access token memory-only.
- Do not add dependencies solely for this change.
- Worker and Pages deployments are separate; this plan makes no deployment.

## Review Focus

- The canonical custom origin `https://knowledgehubmm.com` must receive its exact allow-origin value — pin with `cors.test.js` custom-origin preflight test.
- Every verified Pages origin must remain usable — pin with the same test for each confirmed Pages origin.
- A lookalike or otherwise unlisted origin must not receive an allow-origin value — pin with `cors.test.js` rejected-origin test.
- A preflight without an `Origin` header must not receive an allow-origin value — pin with `cors.test.js` originless-preflight test.
- Allowed credentialed requests must retain `Access-Control-Allow-Credentials: true` — pin with the allowed-origin preflight test.

---

### Task 1: Configure and test exact production CORS origins

**Files:**
- Modify: `wrangler.toml` — production `FRONTEND_URL` and `CORS_ORIGINS`
- Modify: `worker/.env.example` — keep example frontend/CORS values aligned with the canonical domain
- Create: `worker/tests/cors.test.js`

**Interfaces:**
- Consumes: Worker `fetch(request, env)` CORS behavior and `wrangler.toml` production variables.
- Produces: Exact production-origin configuration and integration tests against the locally run Worker.

- [ ] **Step 1: Confirm the active Pages hostname before hard-coding it**

Check the Cloudflare Pages project settings or deployment configuration for the deployed `*.pages.dev` hostname. Keep `https://knowledgehubmm.com`; include a Pages hostname only if confirmed active and intended to remain supported. Do not infer the hostname from the workflow project slug. If the hostname cannot be verified from available configuration, pause and ask the user before adding it.

- [ ] **Step 2: Write failing Worker preflight tests**

Create `worker/tests/cors.test.js` using the existing Node test and Wrangler process pattern. Start `wrangler dev --local` without `--env local` so the Worker uses the production `[vars]` while remaining local. Test `OPTIONS /auth/login` for the canonical origin and each confirmed Pages origin, asserting status `204`, exact `Access-Control-Allow-Origin`, and `Access-Control-Allow-Credentials: true`. Also test a lookalike unlisted origin and a request without `Origin`, asserting neither response includes `Access-Control-Allow-Origin`.

- [ ] **Step 3: Run the targeted test and verify the custom-origin assertion fails**

Run: `node --test worker/tests/cors.test.js`

Expected before the configuration change: the canonical-origin assertion fails because the origin is not currently allowed; the unlisted-origin assertion passes.

- [ ] **Step 4: Update production and example frontend/CORS configuration**

Set production `FRONTEND_URL` to `https://knowledgehubmm.com`. Set production `CORS_ORIGINS` to that exact origin plus only the Pages origins confirmed in Step 1. Update `worker/.env.example` to remove its stale `https://knowledgehubmm.z.com` frontend/CORS values.

- [ ] **Step 5: Run the targeted test and lint the changed Worker test**

Run: `node --test worker/tests/cors.test.js`

Expected: all allowed-origin, rejected-origin, originless-preflight, and credential-header assertions pass.

Run: `npx eslint --no-ignore worker/tests/cors.test.js`

Expected: exit code `0` with no lint errors or warnings. The default ESLint configuration ignores `worker/tests`.

- [ ] **Step 6: Commit only this task’s files**

```bash
git add wrangler.toml worker/.env.example worker/tests/cors.test.js
git commit -m "fix: allow production site in worker CORS" \
  -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```
