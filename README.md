# K-Hub

K-Hub is a React single-page learning platform. The frontend is hosted on Cloudflare Pages and its API is a Cloudflare Worker backed by D1 and R2.

## Current architecture

- Frontend: React 19, Vite, Tailwind CSS 4, and React Router 7 (`src/`)
- API: Cloudflare Worker in `worker/index.js`
- Database and media: Cloudflare D1 (`KHUB_DB`) and R2 (`KHUB_UPLOADS`)
- Frontend: `https://khub-ef0.pages.dev`
- API: `https://khub-api.kaungsethmue2001.workers.dev` by default; override it at build time with `VITE_API_URL`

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

The test setup also applies `worker/seed.local.sql` using local Wrangler state only. Local databases use the canonical `worker/schema.sql` structure. The local migration helper records the catalog and legacy-import migrations as already represented by that canonical schema, then applies later pending migrations (including course publishing metadata). This avoids rerunning historical migrations against tables that are already in their canonical shape. Every command uses Wrangler's local D1 state; production databases are not accessed.

Production D1 migrations are tracked in `worker/d1-migrations/` and are applied by the deployment workflow. The catalog migration canonicalizes categories, bundles, and news while retaining legacy snapshots; the course migration imports legacy course rows into the active catalog without deleting their source records; `0003_course_publishing_metadata.sql` adds the current course category, instructor, pricing, level, featured, publishing, and coming-soon fields. Existing courses remain published by default. Draft courses are hidden from the public catalog and are only visible to authorized staff and their author. Apply migrations to the local database while testing; do not apply them remotely without explicit production authorization. The older `worker/migrations/` scripts (including `0002_soft_delete_and_targeting.sql`, `0003_lessons_camelcase_rename.sql`, and `0004_remote_canonical_migration.sql`) are historical and must not be applied to the production database.

## Access behavior

- Anonymous visitors and non-subscribers receive free lessons only; locked media URLs are removed by the API.
- A half-plan subscription with one paid installment unlocks the first half of a course's lessons.
- Payment proofs are pending until an administrator approves them; rejected proofs include a review reason and can be resubmitted. The second installment is available only after the first installment is approved, and final access requires approval of both.
- Teachers can manage their own courses; admin and sub-admin permissions are enforced by the API.

Password recovery requires the Cloudflare Email Service `EMAIL` binding and the `PASSWORD_RESET_FROM` Worker variable. Those are not configured in the checked-in local setup, so the recovery UI will report that the feature is temporarily unavailable until the service is configured.

## Validation

```bash
npm run lint
npm run build
node --test worker/tests/auth.test.js
```

## Deployment

The GitHub Actions workflows deploy the frontend and Worker separately when `K-Hub-2.0-mobile-view` is updated:

- Frontend: builds `dist/` with the Workers.dev API URL and uploads it to the `khub` Pages project using Wrangler direct upload. Configure `CF_API_TOKEN` as a repository secret.
- API: applies the root Worker schema and pending D1 migrations, then deploys using the root `wrangler.toml`. Configure `CF_API_TOKEN`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` as repository secrets.

For manual deployment, run `VITE_API_URL=https://khub-api.kaungsethmue2001.workers.dev npm run build`, then `npx wrangler pages deploy dist --project-name khub --branch K-Hub-2.0-mobile-view` for Pages and `npm run deploy` for the Worker. The Pages and Worker use their Cloudflare-provided `pages.dev` and `workers.dev` hostnames; no custom domain is configured. Do not deploy the `local` Wrangler environment to production.

The cPanel and old-backend documents describe legacy alternatives. See [CPANEL_GUIDE.md](./CPANEL_GUIDE.md) for static frontend hosting notes and [CPANEL_PRODUCTION.md](./CPANEL_PRODUCTION.md) for the legacy-backend warning.
