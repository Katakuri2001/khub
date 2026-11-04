# K-Hub

K-Hub is a React single-page learning platform. The production frontend is hosted on z.com, and its API is a Cloudflare Worker backed by D1 and R2.

## Current architecture

- Frontend: React 19, Vite, Tailwind CSS 4, and React Router 7 (`src/`)
- API: Cloudflare Worker in `worker/index.js`
- Database and media: Cloudflare D1 (`KHUB_DB`) and R2 (`KHUB_UPLOADS`)
- API URL: `https://api.knowledgehubmm.com` by default; override it at build time with `VITE_API_URL`

`server/` contains an older Express/MongoDB backend and is not the production API. `cloudflare/worker/` is a separate scaffold, not the Worker configured by the root `wrangler.toml`.

## Requirements and local development

Use Node.js 20.19 or later, as specified by the root `package.json`.

```bash
npm ci
```

Set up the isolated local database and synthetic test accounts once:

```bash
npm run db:setup:local
```

This creates an isolated Wrangler D1 database named `khub-local`, applies the schema, and inserts synthetic courses, lessons, reviews, subscriptions, settings, and role-based accounts. It does not access or modify the production database. Generated local secrets and test login credentials are stored in ignored files (`.dev.vars.local` and `.local-test-credentials.json`).

Run the API and frontend in separate terminals:

```bash
npm run dev:api         # Local Worker + D1 + R2 at http://localhost:8787
npm run dev             # Frontend at http://localhost:3000
```

The local Vite configuration points at the local Worker (`.env.local`). Keep it pointed at `http://localhost:8787` when testing; do not connect local test actions to the production API.

The setup command prints generated admin, teacher, and student login credentials. They are only for the local synthetic database; do not reuse them elsewhere. Use `/admin` to test admin features, `/teacher` for teacher tools, and `/my-courses` for the student learning view. The public home and course catalog are available without signing in.

The setup is safe to rerun: fixed demo records are inserted idempotently and local test accounts are refreshed. Existing Wrangler local state using the former database identifier is left untouched.

To re-apply only the schema without seeding fixtures, run `npm run db:migrate:local`. All local database commands and the local Worker explicitly use Wrangler's `--local` mode.

If file watching fails with `ENOSPC`, enable polling:

```bash
VITE_WATCH_POLLING=1 npm run dev
```

## Database

Initialize or update the isolated local D1 schema:

```bash
npm run db:migrate:local
```

The test setup also applies `worker/seed.local.sql` using local Wrangler state only. The deploy workflow applies `worker/schema.sql`, not the local fixture file.

- `0002_soft_delete_and_targeting.sql` adds soft-delete fields and notification targeting.
- `0003_lessons_camelcase_rename.sql` supports the legacy lesson-column rename.
- `0004_remote_canonical_migration.sql` performs the canonical lessons/reviews migration.

## Access behavior

- Anonymous visitors and non-subscribers receive free lessons only; locked media URLs are removed by the API.
- A half-plan subscription with one paid installment unlocks the first half of a course's lessons.
- Subscription activation and the second installment require admin review.
- Teachers can manage their own courses; admin and sub-admin permissions are enforced by the API.

## Validation

```bash
npm run lint
npm run build
node --test worker/tests/auth.test.js
```

## Deployment

The GitHub Actions workflows deploy the frontend and Worker separately when `main` is updated:

- Frontend: builds `dist/`, copies it to `server/public/` with `npm run prepare-deploy`, then uploads that directory to z.com over FTP. Configure `FRONTEND_API_URL`, `Z_FTP_HOST`, `Z_FTP_USERNAME`, `Z_FTP_PASSWORD`, and `Z_FTP_REMOTE_PATH` as repository secrets.
- API: applies the root Worker schema, configures Worker secrets, and deploys using the root `wrangler.toml`. Configure `CF_API_TOKEN`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` as repository secrets.

For manual deployment, run `npm run build` for the frontend and `npm run deploy` for the Worker. Do not deploy the `local` Wrangler environment to production; it uses a separate Worker name and compatibility date.

The cPanel and old-backend documents describe legacy alternatives. See [CPANEL_GUIDE.md](./CPANEL_GUIDE.md) for static frontend hosting notes and [CPANEL_PRODUCTION.md](./CPANEL_PRODUCTION.md) for the legacy-backend warning.
