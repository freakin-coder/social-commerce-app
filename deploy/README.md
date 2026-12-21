# Deployment

Self-contained bundle: Express API + Socket.io + MongoDB + Ollama SLM + web UI, all in Docker Compose on a single host.

## Quick start

```bash
cd deploy
cp .env.example .env
# set JWT_SECRET (openssl rand -hex 32) and CLIENT_URL

docker compose up -d --build
```

First boot pulls ~2.3 GB of models (qwen2.5:3b + nomic-embed-text) — subsequent boots reuse the `ollama-models` volume.

## Services & ports

| Service | Port | Notes |
| --- | --- | --- |
| web (nginx) | 80 | Static SPA; set `VITE_API_URL` at build time or proxy `/api`+`/socket.io` |
| backend | 4000 | REST + Socket.io |
| mongo | internal | Data in `mongo-data` volume |
| ollama | internal | Models in `ollama-models` volume |

## Same-origin vs split setup

- **Same origin (recommended):** put a reverse proxy (Caddy/nginx/Traefik) in front of `web:80` and add `/api` + `/socket.io` proxying to `backend:4000`. Leave `VITE_API_URL` empty.
- **Split:** set `VITE_API_URL=https://api.example.com`, expose backend on 4000 with TLS, and set `CORS_ORIGINS=https://app.example.com`.

## After first boot

```bash
docker compose exec backend node scripts/seed.js   # optional demo data (wipes DB)
docker compose exec backend node scripts/backfill-embeddings.js
```

## Per-client customization

Each deployment is independent — copy this folder per client and change:

- `ADVISOR_DOMAIN` + domain pack in `backend/src/config/domainPacks.js`
- `OLLAMA_CHAT_MODEL` (smaller model for weaker hardware)
- Catalog via the app's Import feature or direct DB import

## Sizing guide

| Host | Chat model | Expected latency |
| --- | --- | --- |
| 4-core ARM / no GPU (Oracle free tier) | qwen2.5:1.5b or 3b | ~5-20 s/reply |
| 8-core x86 CPU | qwen2.5:3b | ~3-10 s/reply |
| Any + modest GPU (6+ GB VRAM) | qwen2.5:7b | ~1-3 s/reply |
