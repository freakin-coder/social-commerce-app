# Cloud deployment — free tier, no credit card

Target architecture:

```
Browser ──▶ Cloudflare Pages (static web app, free)
                │  VITE_API_URL=https://<api-host>
                ▼
        Render/Koyeb free web service (Express + Socket.io)
                │  MONGO_URI ──▶ MongoDB Atlas M0 (free, 512 MB)
                │  OLLAMA_URL ──▶ Cloudflare named tunnel ──▶ your laptop's Ollama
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

## 4. Ollama tunnel (your laptop = the SLM host)

One-time setup after your Cloudflare account exists:

```bash
# login (opens browser)
"/c/Program Files (x86)/cloudflared/cloudflared.exe" tunnel login

# create a named tunnel → gives you a UUID + credentials json
"/c/Program Files (x86)/cloudflared/cloudflared.exe" tunnel create vibe-ollama

# route a hostname (in Zero Trust → Networks → Tunnels, or via config.yml):
#   vibe-ollama.example.com  →  http://localhost:11434

# run it (config at %USERPROFILE%\.cloudflared\config.yml)
"/c/Program Files (x86)/cloudflared/cloudflared.exe" tunnel run vibe-ollama
```

Set `OLLAMA_URL=https://vibe-ollama.example.com` in the API env. Keep the tunnel
running (or set it to auto-start) whenever you want live AI replies.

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
