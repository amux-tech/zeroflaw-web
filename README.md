# ZeroFlaw by AMUX — Standalone Static Frontend

Zero-build site: just `index.html`, `styles.css`, `app.js`, `api-config.js`, `.nojekyll`.
**API URL:** edit `const ZEROFLAW_API_BASE_URL` at the top of `app.js` to your live backend origin, e.g. `"https://zeroflaw-api.onrender.com"` (no trailing slash). When opened on `localhost` / `127.0.0.1`, `app.js` automatically falls back to `http://localhost:8080`.

## 1. Push `zero-web/` to its own GitHub repo

```bash
cd zero-web
git init && git add -A && git commit -m "ZeroFlaw static dashboard"
git branch -M main
git remote add origin https://github.com/RAJVENKADAM/zeroflaw-web.git
git push -u origin main
```

## 2. Enable GitHub Pages

In the new repo: **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save.**
The site goes live at `https://rajvenkadam.github.io/zeroflaw-web/` (or attach your custom domain `amux.in` under **Settings → Pages → Custom domain**).
