# Architecture

```
┌───────────────┐   REST /api/*  (JWT Bearer)   ┌──────────────────────────┐      ┌───────────┐
│ frontend-web  │ ────────────────────────────▶ │ backend (Express 5)      │ ───▶ │ MongoDB   │
│ React + Vite  │ ◀──── Socket.io (JWT auth) ── │  routes → services       │      └───────────┘
└───────────────┘                               │  Socket.io server        │      ┌───────────┐
┌───────────────┐                               │  storage: Cloudinary or  │ ───▶ │ Cloudinary│
│frontend-mobile│ ────────── same API ────────▶ │  local /uploads          │      └───────────┘
│ Expo Router   │ ◀──────── same socket ─────── │  mailer: SMTP or console │
└───────────────┘                               └──────────────────────────┘
```

## Backend (`backend/src`)

| Folder | Responsibility |
| --- | --- |
| `config/` | Environment parsing (`env.js`) and Mongo connection. |
| `middleware/` | `requireAuth` / `optionalAuth` (JWT), Zod `validate`, Multer image upload (8 MB, 4 files), error handler. |
| `models/` | Mongoose schemas — see [DATABASE.md](DATABASE.md). |
| `routes/` | `auth`, `users`, `posts`, `chat`, `notifications`, `products`, `uploads`. |
| `services/` | `storage` (Cloudinary ↔ disk), `mailer`, `chat` (send/read logic shared by REST + socket), `notify`, `realtime` (presence map + `emitToUser`), `serializers`, `advisor` (catalog matching + Ollama SLM chat). |
| `socket/` | Socket.io server: JWT handshake, per-user rooms, chat/typing/presence events. |

Key decisions:

- **Cursor pagination** on `_id` (`?cursor=<lastId>&limit=n`) for feeds, comments, messages and notifications → stable infinite scroll.
- **Denormalised counters** (`likesCount`, `followersCount`, …) updated with `$inc`; join collections (`Like`, `Save`, `Follow`) have unique compound indexes so actions are idempotent.
- **One-to-one conversations** keyed by the sorted participant pair (`participantsKey`), with a per-user unread map for O(1) badges.
- **Realtime fan-out** goes through `user:<id>` rooms, so multiple tabs/devices per user all receive events. Presence is in-memory with connection counting; for horizontal scaling add the Socket.io Redis adapter and move presence to Redis.
- **Storage abstraction**: if `CLOUDINARY_*` env vars are set, images go to Cloudinary; otherwise to `backend/uploads` served at `/uploads`. Clients resolve relative URLs against the API origin.
- **Password reset**: random 32-byte token, only its SHA-256 hash is stored, 1 h expiry. Emailed via SMTP or logged to the console in dev (dev responses also include `devResetToken`).
- **Security**: bcrypt hashes, Helmet, CORS allow-list (`CORS_ORIGINS`), rate-limited auth routes, Zod validation on every write.

## Web (`frontend-web/src`)

- `lib/api.js` — fetch wrapper with JWT, all endpoint helpers; token in `localStorage`.
- `context/AuthContext` — session bootstrap via `/auth/me`; `context/RealtimeContext` — socket, presence, unread counts, toasts.
- `hooks/useInfiniteList` — IntersectionObserver-based infinite scroll over cursor pages.
- `pages/` — Auth (login/signup/forgot/reset), Feed, Explore, PostDetail, Profile (+ edit modal, followers/following), Messages, Notifications, Saved, Shop, ProductDetail.
- Responsive: sidebar on desktop, bottom tab bar on small screens.

## Mobile (`frontend-mobile/src`)

- Expo Router file-based routes in `src/app/`: `login`, `signup`, `forgot-password`, `(tabs)/{index,explore,create,messages,profile}`, `post/[id]`, `user/[username]`, `follows/[username]`, `chat/[id]`, `product/[id]`, `new-product`, `notifications`, `edit-profile`, `saved`.
- `Stack.Protected` guards switch between the auth screens and the app based on the session.
- Same API client/realtime design as web; token in AsyncStorage; images via `expo-image-picker` uploaded as multipart.

## Commerce roadmap

Already modelled: `Product` (seller, price, currency, stock, images, affiliate link, active flag), product tags on posts, shop tab on profiles, buyer ↔ seller chat.

Next steps when checkout is needed:

1. `Order` collection (`buyer`, `seller`, `items[{product, qty, price}]`, `status`, `paymentIntentId`) + `/api/orders` routes.
2. Stripe (or Razorpay) payment intents, webhooks to move orders through `pending → paid → shipped → delivered`.
3. Notification types `order` / `review`; product `Review` collection and rating aggregates.
4. Affiliate attribution: add `ref` query param to affiliate links and a `Click` collection for creator analytics.
