# Vibe — social + content + commerce

A full-stack platform where creators and sellers (beauty, fitness, fashion, food, marketplaces) post content, chat in real time and list products.

| Part | Stack | Path |
| --- | --- | --- |
| API + realtime | Node 20.19+/22, Express 5, MongoDB (Mongoose), JWT, Socket.io, Cloudinary (or local disk) | [`backend/`](backend) |
| Web app | React 19 + Vite + Tailwind CSS v4, React Router, socket.io-client | [`frontend-web/`](frontend-web) |
| Mobile app | Expo SDK 58 (React Native 0.88), Expo Router — runs on iOS, Android and web | [`frontend-mobile/`](frontend-mobile) |
| Docs | Architecture, API reference, database schema | [`docs/`](docs) |

## Features

- **Auth** — email/username + password signup & login, JWT, logout, forgot/reset password (email via SMTP or console in dev).
- **Profiles** — username, display name, bio, avatar upload, website, niche, role (user/creator/seller), follow/unfollow, followers/following lists.
- **Posts** — text + up to 4 images, `#hashtags`, category, product tags, edit/delete, infinite-scroll feed (For you / Following / category / hashtag), likes, comments, saves.
- **Chat** — one-to-one conversations over Socket.io with typing indicator, online/offline presence, timestamps, read receipts ("Seen") and unread badges; REST fallback.
- **Notifications** — likes, comments, new followers and messages, pushed live and listed with unread counts.
- **Commerce layer** — products with price, stock, images, category, skin-type/ingredient attributes and affiliate/buy link; creator shops on profiles; product tags on posts; "Message seller". Orders/checkout are a planned extension (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).
- **AI advisor** — a beauty/shopping assistant (`/advisor`) powered by a local SLM via Ollama (`OLLAMA_URL`, `OLLAMA_MODEL`, default `qwen2.5:3b`). It retrieves matching products from the live catalog (skin type, ingredients, seller follows, stock) and explains them in a consultant voice. If Ollama is unreachable it falls back to plain catalog matches; set `ADVISOR_ENABLED=false` to disable.

## Run locally

Prerequisites: **Node.js 20.19+ or 22+** (Vite 8 and Expo SDK 58 require it) and **MongoDB 6+** on `mongodb://127.0.0.1:27017` (or `docker run -d -p 27017:27017 mongo:7`).

```bash
# 1. Backend API on http://localhost:4000
cd backend
cp .env.example .env          # set JWT_SECRET; Cloudinary/SMTP are optional
npm install
npm run seed                  # optional demo data (wipes the configured DB)
npm run dev                   # or: npm start

# 2. Web app on http://localhost:5173 (proxies /api, /uploads and /socket.io to :4000)
cd frontend-web
npm install
npm run dev

# 3. Mobile app (Expo)
cd frontend-mobile
npm install
npx expo start                # scan the QR code with Expo Go, or press a / i / w
```

Demo accounts after `npm run seed` (development only): `glowbymia`, `coachryan`, `threadsbyzoe`, `chefkai`, `demo` — password `password123`.

The mobile app reaches the API at `EXPO_PUBLIC_API_URL` if set, otherwise at port 4000 on the same host that serves the Expo bundle (works for Expo Go on a phone on the same Wi-Fi, simulators and `expo start --web`). Android emulators without a dev server host fall back to `http://10.0.2.2:4000`.

## Tests & checks

```bash
cd backend && npm test                 # Jest + Supertest + in-memory MongoDB + Socket.io client (14 integration tests)
cd frontend-web && npx oxlint src && npm run build
cd frontend-mobile && npx expo lint && npx expo-doctor && npx expo export --platform web
```

## Demo / production builds

- **Web:** `cd frontend-web && VITE_API_URL=https://api.example.com npm run build` → static files in `dist/`.
- **Mobile web:** `cd frontend-mobile && EXPO_PUBLIC_API_URL=https://api.example.com npx expo export --platform web` → `dist/`.
- **iOS/Android binaries:** `cd frontend-mobile && npx eas-cli@latest build --profile preview` (requires an Expo account).
- **API:** `NODE_ENV=production JWT_SECRET=... MONGO_URI=... CORS_ORIGINS=https://app.example.com npm start`. Production refuses to boot without a real `JWT_SECRET`. Configure Cloudinary so uploads survive redeploys.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [REST + Socket.io API reference](docs/API.md)
- [Database schema](docs/DATABASE.md)
