# Fixing Deployed Login CORS and Reloaded Sessions

## Intent

Restore reliable browser login on the deployed K-Hub site and keep authenticated sessions working after a page reload. The investigation found two separate blockers:

- The Worker currently allows only `https://khub-ef0.pages.dev` in `CORS_ORIGINS`; requests from `https://knowledgehubmm.com` are rejected by the browser's CORS checks.
- The access token is intentionally held in memory. On reload, `useAuth` validates without first refreshing from the HttpOnly cookie, so the Worker rejects the request and the frontend clears the session.

## Goals

- Allow requests only from the verified production frontend origins, using exact origin matches and no wildcard.
- Use the existing refresh-cookie flow during auth bootstrap when the in-memory access token is missing, then validate the refreshed session through the existing validation path.
- Preserve role-based routing and authorization behavior.
- Cover allowed and rejected origins, plus session restoration after a full reload.

## Non-goals

- Redesign token storage, cookies, or the authentication model.
- Change role permissions, account data, or password flows.
- Deploy changes or test hosted login with a real account as part of this design phase.

## Approaches

1. **Surgical fixes (selected):** Update the Worker’s exact CORS allowlist and canonical frontend URL, then refresh from the existing HttpOnly cookie during auth bootstrap before validation. This addresses both observed failure points while retaining the current auth architecture.
2. **Broader auth redesign:** Rework session persistence, refresh, and validation across the application. This is wider than the evidence requires and adds risk without addressing the immediate issues more directly.

The surgical approach was selected for its limited scope and reuse of the existing refresh helper and validation flow.

## Design

### CORS and frontend URL

Set `FRONTEND_URL` to `https://knowledgehubmm.com` so Worker-generated frontend links, including password-reset links, use the canonical site. Set `CORS_ORIGINS` to a comma-separated list of exact, verified frontend origins, retaining any Pages origin that must continue to work. Do not use a wildcard.

Before editing the configuration, verify the Pages project’s actual `*.pages.dev` hostname and whether any additional production origin such as `www.knowledgehubmm.com` is in use. The current Worker configuration names `khub-ef0.pages.dev`, while the frontend deployment workflow names the project `khub`; only confirmed origins should be included.

Keep `worker/.env.example` aligned with the canonical frontend domain so local configuration examples do not preserve the stale `knowledgehubmm.z.com` value.

### Session bootstrap

When the auth provider starts without an in-memory access token, use the existing `refreshAccessToken()` helper to refresh from the HttpOnly cookie. If it returns a token, continue through the existing `validateSession` path and restore the user and role-specific route. If refresh or validation fails, retain the existing signed-out behavior and clear stale auth state. Do not persist the access token in browser storage.

## Acceptance criteria

- Preflight from every verified frontend origin receives the matching `Access-Control-Allow-Origin` and credential permission; an unlisted origin receives no allow-origin header.
- Login from `https://knowledgehubmm.com` reaches the Worker successfully.
- After login, a full browser reload restores the session from the refresh cookie; protected requests no longer fail solely because the in-memory access token was reset.
- Invalid or expired refresh cookies still result in a signed-out state, and role-based access checks remain unchanged.
- Verification uses a dedicated test identity for hosted login, if one is later provided; no production user credentials are used.

## Constraints and implementation calls

- Keep the refresh token HttpOnly and the access token memory-only.
- Reuse existing Worker CORS matching and frontend refresh/validation helpers.
- Prefer focused tests using existing test tooling; do not add dependencies solely for this change.
- Worker and Pages deployments are separate. Any eventual deployment must account for the Worker configuration and frontend build independently and requires explicit authorization.

## Remaining verification

The actual Pages hostname and any additional production origins must be confirmed before implementation. The deployed Pages document could not be inspected during the earlier diagnosis, so the frontend’s deployed API URL also remains unverified.
