# Vibe — web app

React 19 + Vite + Tailwind CSS v4. Requires Node 20.19+ or 22+.

```bash
npm install
npm run dev        # http://localhost:5173, proxies /api, /uploads, /socket.io → http://localhost:4000
npm run build      # production bundle in dist/
npx oxlint src     # lint
```

Environment (`.env`, see `.env.example`):

- `VITE_API_URL` — API origin for production builds (leave empty in dev to use the Vite proxy).
- `API_PROXY_TARGET` — dev proxy target (default `http://localhost:4000`).

See the [root README](../README.md) and [docs](../docs) for the full setup.
