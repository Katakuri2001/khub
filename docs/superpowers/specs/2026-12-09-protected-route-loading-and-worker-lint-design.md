# Protected Route Loading and Worker Lint Design

## Intent

Keep protected pages from redirecting valid users to login or briefly showing a stale cached role while the existing auth provider restores and validates the session. Also make the targeted Worker file lint clean without suppressing valid checks.

## Goals

- Have protected routes wait for `AuthProvider` to finish bootstrapping before deciding access.
- Show an accessible loading status only on protected routes; public routes remain available.
- Remove the two unused local variables reported in `worker/index.js`.
- Teach ESLint that `WebSocketPair` is a readonly Cloudflare Worker runtime global.

## Non-goals

- Change authentication, token, cookie, or API authorization behavior.
- Block public pages during session restoration.
- Suppress lint rules or broaden the lint configuration to unrelated Worker files.
- Fix unrelated pre-existing worktree changes or lint findings outside this request.

## Approaches

1. **Route-scoped AuthContext gate (chosen):** `RequireRoles` reads `user` and `loading` from the existing provider. The provider starts in a loading state, preventing cached roles from rendering before validation. Protected routes show a status message while loading, then render, redirect to login, or redirect unauthorized roles. Public routes are unaffected.
2. **App-wide auth screen:** Wait for restoration before rendering any route. This is simpler globally but needlessly blocks public pages.
3. **Per-route refresh logic:** Let each protected page initiate its own restoration. This duplicates provider responsibilities and risks inconsistent behavior.

## Implementation Notes

Extract `RequireRoles` into `src/components/RequireRoles.jsx` so the real guard can be verified in an isolated harness without importing unrelated teacher components that currently have parse errors. Remove the unused `q` and `role` assignments in `worker/index.js`; their surrounding logic already uses the needed answer fields and the shared ownership helper. Add `WebSocketPair` as a readonly global in the Worker ESLint configuration rather than disabling `no-undef`. Verify the protected-route loading and redirect states, run focused auth tests, and confirm `npx eslint --no-ignore worker/index.js` passes.
