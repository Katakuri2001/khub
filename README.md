# K-Hub — Futuristic Learning Platform (React + Cloudflare Workers)

Frontend: React 19 + Vite (rolldown) + Tailwind v4 · hosted on z.com
Backend: Cloudflare Worker (`worker/index.js`) + D1 + R2 · JWT auth

## Local development

```bash
npm install
npm run dev            # frontend on :3000 (or --port 5173 if 3000 is busy)
```

Backend (works on Node 20 via the compatibility-date fallback):

```bash
npm run dev:api        # = wrangler dev -e local --port 8787
```

- `[env.local]` in `wrangler.toml` pins `compatibility_date = "2026-05-03"` so wrangler 4.86's
  bundled runtime can run on Node 20. Production (`npm run deploy`) keeps `2026-08-09`.
- If you ever switch between wrangler major versions locally and D1 fails to start with a
  `_cf_ALARM`/SQLite error, wipe `.wrangler/state` and re-run `npm run db:migrate:local`.

Point the frontend at the local worker:

```bash
VITE_API_URL=http://localhost:8787 npm run dev
```

If inotify watchers are exhausted (`ENOSPC`), enable polling:

```bash
VITE_WATCH_POLLING=1 npm run dev
```

`.dev.vars` (local only, never commit real values):

```
JWT_SECRET=<long-random-secret>
JWT_REFRESH_SECRET=<different-long-random-secret>
ADMIN_SETUP_KEY=<strong-random-setup-key>
AUTH_COOKIE_SECURE=false
AUTH_COOKIE_SAME_SITE=Lax
```

## Database migrations

Fresh install:

```bash
npx wrangler d1 execute KHUB_DB --local --file worker/schema.sql
```

Existing remote DB (already applied 2026-08): see `worker/migrations/`.

- `0002_soft_delete_and_targeting.sql` — deletedAt columns + notification targeting
- `0003_lessons_camelcase_rename.sql` — legacy snake_case lessons (optional)
- `0004_remote_canonical_migration.sql` — canonical lessons/reviews swap

## Roles & permissions

| Action | user | teacher | sub-admin | admin |
|---|---|---|---|---|
| Browse free lessons / previews | ✔ | ✔ | ✔ | ✔ |
| Subscribe (full or 2-time) | ✔ | ✔ | ✔ | ✔ |
| Create courses | — | ✔ if `permitted` | ✔ | ✔ |
| Upload lessons/PDF/videos | — | own courses | ✔ | ✔ |
| Approve subscriptions | — | — | ✔ | ✔ |
| Create teachers | — | — | ✔ | ✔ |
| Delete users / teachers | — | — | ✘ | ✔ (soft delete only) |
| View analytics / stats | — | — | ✔ | ✔ |

## Access gating (server-enforced)

- Anonymous / non-subscriber → free lessons only, paid URLs stripped
- Half-plan with 1 payment → first half of lessons unlocked
- Admin approval required before any subscription becomes active
- Second installment: student submits proof from My Courses → admin verifies

## Testing

End-to-end API suite (41 assertions): see `/tmp/opencode/e2e.sh` pattern — covers auth,
gating, subscriptions, reviews, progress, notifications, role restrictions and soft delete.

```bash
npm run lint
npm run build
```

## Deployment

```bash
npm run deploy               # backend to Cloudflare (compat date 2026-08-09)
npm run build                # frontend bundle -> dist/ (upload to z.com)
```

Note: never deploy with `-e local` — that env is dev-only (older compat date, separate
worker name `khub-api-local`).
