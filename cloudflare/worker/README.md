# Cloudflare Worker Scaffold (Legacy)

This directory is an older standalone Worker scaffold. It is **not** the Worker deployed by the current project workflows.

The active Worker entry point is `worker/index.js`, configured by the root `wrangler.toml`. Its bindings, local development command, secrets, and deployment process are documented in the root [README.md](../../README.md).

Do not use this scaffold's Wrangler configuration or its older `wrangler publish` instructions for the production API.
