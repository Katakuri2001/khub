# Static Frontend Hosting on cPanel

This guide covers hosting the built React frontend as static files. The production API remains the Cloudflare Worker described in [README.md](./README.md); a cPanel Node.js application is not needed to serve the frontend.

## Build

Use Node.js 20.19 or later, install the repository dependencies, and build from the repository root:

```bash
npm ci
npm run build
```

Vite writes the static site to `dist/`. The frontend API URL is embedded at build time. For a non-default API URL, set `VITE_API_URL` before running the build.

## Upload

Back up the current document root, then upload the **contents** of `dist/` to the cPanel document root (commonly `public_html`). Keep existing required hosting files and `.htaccess` rules when replacing site files. Do not configure `index.html` as a Node.js startup script.

For React Router deep links, configure Apache to serve the SPA entry point when a requested path is not a real file or directory. A basic root-domain rule is:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
```

If the app is hosted below the domain root, adjust `RewriteBase` and the fallback path to match that subdirectory.

## Verify

- Open the site over HTTPS and test both the homepage and a nested route directly.
- Check the browser console and network panel for failed assets or API requests.
- Confirm `VITE_API_URL` points to the intended API deployment.
- Use cPanel AutoSSL or the hosting provider's equivalent to maintain HTTPS.

The repository includes deployment scripts for earlier cPanel workflows. Review them before use; they are not the deployment path used by the current GitHub Actions workflows.
