# Legacy cPanel Backend Deployment

> **Archived guidance:** These notes describe an older Express/MongoDB backend and do not match the current production API. Do not use this guide to deploy the current K-Hub backend.

The active API is the Cloudflare Worker configured by the root `wrangler.toml`, with D1 and R2 bindings. The frontend is built as static files and deployed separately. Follow the current [README.md](./README.md) for development and deployment.

The repository still contains the legacy Express/MongoDB implementation under `server/` and older cPanel scripts. They are retained for reference only; deploying them requires intentionally restoring that architecture and separately reviewing its configuration, data, and security requirements.
