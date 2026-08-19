# KHUB Cloudflare Worker

This folder contains a scaffold Cloudflare Worker for the KHUB backend API. It implements minimal `/signin` and `/validate` endpoints using a D1 database for user lookup and an R2 bucket binding for uploads (upload code not included here).

Files
- `worker.js` — Worker handler implementing `/signin`, `/validate`, and `/health`.
- `wrangler.toml` — Wrangler config (fill `account_id`, `zone_id`, and bucket/database names).
- `package.json` — dependencies used by the worker (bcryptjs).

Required bindings & secrets
- D1 database binding name: `KHUB_DB` (configured in `wrangler.toml`)
- R2 bucket binding name: `KHUB_UPLOADS` (configured in `wrangler.toml`)
- Secret: `JWT_SECRET` — HMAC secret used to sign access tokens
- (Optional) `JWT_REFRESH_SECRET` for refresh token signing
- `FRONTEND_ORIGIN` Vairable: frontend origin used for CORS (set in `wrangler.toml`)

Setup & publish
1. Install Wrangler and dependencies in this folder:
```bash
cd cloudflare/worker
npm install
npm install -g wrangler
```
2. Authenticate Wrangler and configure `wrangler.toml` (`account_id`, `zone_id`, `route`).
3. Add secrets and bindings:
```bash
wrangler secret put JWT_SECRET
# if using refresh tokens
wrangler secret put JWT_REFRESH_SECRET
```
4. Ensure D1 database and R2 bucket are created and the binding names match `wrangler.toml`.
5. Publish:
```bash
wrangler publish
```

Notes
- The Worker uses a lightweight custom JWT implementation (HS256 via Web Crypto). It avoids bundling large JWT libraries.
- Password verification uses `bcryptjs` (pure JS). Watch for CPU cost on high traffic.
- Adjust SQL queries in `worker.js` to match your D1 schema (column names, id field, passwordHash column name).
