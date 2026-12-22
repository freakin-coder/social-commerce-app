# Cloud deployment — free tier, no credit card

Target architecture:

```
Browser ──▶ Cloudflare Pages (static web app, free)
                │  VITE_API_URL=https://<api-host>
                ▼
        Render/Koyeb free web service (Express + Socket.io)
                │  MONGO_URI ──▶ MongoDB Atlas M0 (free, 512 MB)
                │  OLLAMA_URL ──▶ Tailscale Funnel ──▶ laptop ollama-proxy ──▶ Ollama :11434
```

All signups are free and need no credit card. Laptop must be on for AI replies;
without it the advisor falls back to keyword product matching automatically.

## 1. MongoDB Atlas (database)

1. Sign up at mongodb.com/cloud (email, no card) → create a **free M0 cluster** (AWS region closest to you).
2. Database Access → add user `vibe` with a generated password.
3. Network Access → allow `0.0.0.0/0` (demo only; tighten later).
4. Connect → Drivers → copy the **SRV** string, e.g.
   `mongodb+srv://vibe:<password>@cluster0.xxxxx.mongodb.net/vibe?retryWrites=true&w=majority`

## 2. Backend API (Render blueprint — easiest)

1. Push this repo to GitHub (needs your PAT — see "GitHub push" below).
2. Render dashboard → **New → Blueprint** → connect repo → it reads `deploy/render.yaml`.
3. Fill the `sync: false` env vars in the dashboard:
   - `MONGO_URI` — Atlas SRV string from step 1
   - `JWT_SECRET` — `openssl rand -hex 32` (or any 64-char random string)
   - `CORS_ORIGINS` + `CLIENT_URL` — your Pages URL, e.g. `https://vibe.pages.dev` (add later once known; you can update and redeploy)
   - `OLLAMA_URL` — your tunnel URL from step 4 (can add later; advisor degrades gracefully until then)
4. Deploy → note the URL, e.g. `https://vibe-api.onrender.com`. Verify `https://vibe-api.onrender.com/api/health`.

**Koyeb alternative:** App → GitHub repo → build `backend/Dockerfile`… actually Koyeb builds from source: set build command `npm ci`, run `node src/server.js`, root dir `backend`, same env vars. Free eco instance stays awake (no sleep) but is smaller.

## 3. Frontend (Cloudflare Pages)

1. Pages → **Connect to Git** → this repo → framework preset **None**.
2. Build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `frontend-web`
3. Environment variable: `VITE_API_URL=https://<your-api-host>` (from step 2).
4. Deploy → you get `https://<project>.pages.dev`. Go back and set `CORS_ORIGINS` + `CLIENT_URL` on the API to this URL.

The `public/_redirects` file already handles SPA client-side routing.

## 4. Ollama tunnel (your laptop = the SLM host) — Tailscale Funnel (chosen path)

**Current setup (verified working 2026-12-22):**

```
OLLAMA_URL=https://laptop-lfob71uj.tailc3582b.ts.net
```

How it works:

- `tailscale funnel --bg 11500` exposes `https://laptop-lfob71uj.tailc3582b.ts.net` → `127.0.0.1:11500`
- `backend/scripts/ollama-proxy.js` listens on `127.0.0.1:11500` and forwards to Ollama `127.0.0.1:11434`, rewriting the `Host` header — required because Ollama returns 403 for non-localhost Host headers (DNS-rebinding protection)
- Funnel survives reboots (Tailscale service). The proxy script does NOT auto-start yet — run `node backend/scripts/ollama-proxy.js` after boot, or add a Scheduled Task / `pm2` later.

One-time setup steps were:

1. Install Tailscale on the laptop, log in (free, no card)
2. Enable Funnel once: `tailscale funnel --bg 11434` prints an enable URL → approve in browser
3. Start the proxy: `node backend/scripts/ollama-proxy.js`
4. Repoint funnel: `tailscale funnel --https=443 off && tailscale funnel --bg 11500`

Set `OLLAMA_URL=https://laptop-lfob71uj.tailc3582b.ts.net` in the API env. Keep the
laptop awake for live AI replies; without it the advisor falls back to keyword
product matching automatically.

### Cloudflare named tunnel (alternative, needs a domain you own)

Kept for later — useful once a real domain exists (e.g. for the product site).
A `vibe-ollama` tunnel is already installed as a Windows service on this machine,
but it has no public hostname until `productai.com`-style zone exists on the
Cloudflare account (that domain belongs to someone else — do NOT use it).

```bash
# If a domain is later added to Cloudflare:
# Zero Trust → Networks → Tunnels → vibe-ollama → Published application routes
#   ollama.<yourdomain> → http://localhost:11500   (use the proxy port!)
# then OLLAMA_URL=https://ollama.<yourdomain>
```

Note: quick tunnels (`--url`, trycloudflare.com) need no account but rotate URLs
and were returning edge 403s — don't use them for this.

## 5. Seed demo data (optional)

```bash
# locally, pointed at Atlas:
MONGO_URI="<atlas SRV>" node backend/scripts/seed.js
MONGO_URI="<atlas SRV>" node backend/scripts/backfill-embeddings.js
# embeddings hit OLLAMA_URL — run with the tunnel up, or run backfill locally
# with local Ollama then re-run against Atlas… simplest: seed+backfill locally
# against Atlas URI while tunnel is up.
```

## GitHub push (needed for Render/Pages deploys)

The repo is public for cloning but pushing needs auth:

- Create a PAT at github.com → Settings → Developer settings → Tokens (classic) → `repo` scope, or
- Run `git push` yourself in `D:\new_sofwares\social-commerce-app`.

## Verify end-to-end

1. `https://<api>/api/health` → `{"ok":true}`
2. Open Pages URL → sign up / log in (`demo` / `password123` after seeding)
3. Advisor → send "oily skin and acne" → product cards + AI reply (tunnel up) or fallback text (tunnel down)
