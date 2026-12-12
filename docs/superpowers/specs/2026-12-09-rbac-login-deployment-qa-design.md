# K-Hub Login, RBAC, and Deployment QA Design

## Intent

Find where login or role-based access fails in the deployed K-Hub experience by first establishing a known-good local result and then comparing the deployed frontend/API path. This is diagnostic work; it does not authorize changing application code, account data, secrets, or deployment configuration.

## Goals

- Verify local sign-in and post-login navigation for the seeded learner, teacher, admin, and sub-admin identities.
- Verify API authorization for unauthenticated, permitted, and disallowed roles using isolated local D1 data.
- Establish that Cloudflare Pages serves the frontend and that the separately deployed Worker is the authentication/API service.
- Compare the deployed login page's configured API origin, browser request/response behavior, CORS, cookies, and role routing against local behavior.
- Keep evidence sufficient to identify the failing boundary: Pages/build config, network/CORS, Worker authentication, or role authorization.

## Non-goals

- Fixing bugs, changing RBAC policy, changing secrets or Cloudflare configuration, applying remote migrations, or deploying.
- Testing with customer credentials or reading customer records.
- Creating or changing production users unless a specific dedicated test account is agreed and necessary. The current approval covers a dedicated test identity and its authentication/rate-limit side effects, not arbitrary production data changes.
- Claiming the live deployment is broken based only on connection failures from this environment.

## Approaches considered

1. **Local synthetic tests followed by deployed comparison (selected):** Establish local ground truth using the existing isolated D1 setup and role-based fixtures, then inspect and test the deployed frontend/API with a dedicated test identity. This best separates application logic from deployment/environment differences.
2. **Deployed-only login test:** Faster if the deployed stack is reachable, but cannot distinguish a deployment issue from an existing code/config defect and risks testing without local ground truth.
3. **Local-only test:** Safest and useful for RBAC coverage, but cannot establish why the user's current deployed site fails.

The selected sequence is local first, deployed second. The repository currently has 25 local-only commits and a dirty working tree; all existing changes will be preserved and left uncommitted/unpushed.

## Test outline

### Phase 1: Local baseline

- Confirm local D1 and Worker configuration remains explicitly local.
- Use synthetic seeded accounts; do not use production credentials.
- Exercise the browser login flow and verify expected post-login destinations: admin/sub-admin to `/admin`, teacher to `/teacher`, learner to the public/learner experience.
- Check protected routes and representative Worker endpoints for unauthenticated 401, role-denied 403, and permitted access.
- Use existing tests where they cover the behavior; any added or temporary fixtures must remain local and be cleaned up.

### Phase 2: Deployed comparison

- Inspect the live Pages page and built frontend API target without submitting customer data.
- Verify the live Worker health and login CORS preflight before an authenticated attempt.
- If reachable, use only a dedicated test account and capture sanitized status, response shape, cookie attributes, browser console/network errors, and role routing. Do not retain tokens, passwords, or personal data.
- Compare each observed boundary with the local baseline. If URLs remain unreachable from this environment, stop at the reachable read-only checks and request an alternate test environment or evidence; do not report the deployment as down based solely on a local connection reset.

## Constraints and safety

- Do not push, merge, commit, deploy, run remote migrations, or edit the existing uncommitted work.
- Use only the dedicated test account for hosted authentication. A login attempt can update production rate-limit and refresh-session records; no unrelated user/account operations are in scope.
- If a staff-role login requires existing privileged credentials or account changes beyond that dedicated identity, pause and ask before doing so.
- Redact all credentials, tokens, cookies, and user data from logs and the final report.

## Exit criteria

Report the local role matrix, deployed read-only reachability, hosted test result if completed, and the first boundary where observed behavior diverges. Any proposed code or production configuration change will be presented separately for approval.
