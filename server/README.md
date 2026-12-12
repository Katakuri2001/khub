# Legacy Express Backend

This directory contains an older Express/MongoDB backend. It is not the production API used by the current frontend or the root Cloudflare Worker deployment.

`npm start` runs `src/index.js`, which connects to MongoDB and serves the legacy API on port 4000 by default. It requires a reachable MongoDB instance and suitable environment variables; production mode requires `MONGODB_URI`, `JWT_SECRET`, and `JWT_REFRESH_SECRET`.

Do not use the development defaults or deploy this backend as a replacement for the Cloudflare Worker without first reviewing its routes, authentication, data, and deployment configuration. For the active application setup, see the root [README.md](../README.md).
