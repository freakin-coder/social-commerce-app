# API reference

Base URL: `http://localhost:4000/api`. JSON in/out. Authenticated routes need `Authorization: Bearer <token>`.
Errors: `{ "error": "message" }` with a 4xx/5xx status. Lists return `{ items, nextCursor }`; pass `?cursor=<nextCursor>&limit=<n>` for the next page (`nextCursor: null` = end).

Auth legend: 🔒 required · 🔓 optional (adds viewer-specific fields such as `liked`, `saved`, `isFollowing`) · — public.

## Auth

| Method | Path | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/auth/signup` | — | `{ email, username, password, displayName? }` | `201 { token, user }` |
| POST | `/auth/login` | — | `{ identifier, password }` (email or username) | `{ token, user }` |
| POST | `/auth/logout` | 🔒 | — | `{ ok }` (client discards the token) |
| GET | `/auth/me` | 🔒 | — | `{ user }` |
| POST | `/auth/forgot-password` | — | `{ email }` | `{ ok, message, devResetToken? }` (token only outside production when SMTP is not configured) |
| POST | `/auth/reset-password` | — | `{ token, password }` | `{ token, user }` |
| POST | `/auth/change-password` | 🔒 | `{ currentPassword, newPassword }` | `{ ok }` |

Usernames: 3–30 chars, lowercase letters, numbers, `.` and `_`. Passwords: 6–128 chars. `/auth/*` is rate-limited.

## Users & social graph

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/users?q=&limit=` | 🔓 | Search by username/display name → `{ items: User[] }` |
| GET | `/users/online` | 🔒 | `{ userIds }` currently connected |
| PATCH | `/users/me` | 🔒 | `{ displayName?, username?, bio?, avatarUrl?, website?, category?, role? }` → `{ user }` |
| GET | `/users/:username` | 🔓 | `{ user }` incl. `isFollowing`, `followsYou`, `isMe`, `isOnline` |
| GET | `/users/:username/posts` | 🔓 | Paginated posts |
| GET | `/users/:username/products` | 🔓 | `{ items: Product[] }` (shop) |
| GET | `/users/:username/followers` | 🔓 | Paginated user summaries |
| GET | `/users/:username/following` | 🔓 | Paginated user summaries |
| POST | `/users/:username/follow` | 🔒 | `{ isFollowing: true, followersCount }` + `follow` notification |
| DELETE | `/users/:username/follow` | 🔒 | `{ isFollowing: false, followersCount }` |

## Posts

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/posts?scope=all\|following&category=&tag=&cursor=&limit=` | 🔓 | Feed, newest first |
| GET | `/posts/saved` | 🔒 | Viewer's saved posts |
| POST | `/posts` | 🔒 | `{ text?, images?: [{url, publicId?}], category?, products?: productId[] }` → `201 { post }`. Needs text or an image; hashtags parsed into `tags`. |
| GET | `/posts/:id` | 🔓 | `{ post }` |
| PATCH | `/posts/:id` | 🔒 author | Same fields as create → `{ post }` |
| DELETE | `/posts/:id` | 🔒 author | Removes likes/saves/comments too |
| POST / DELETE | `/posts/:id/like` | 🔒 | `{ liked, likesCount }`; like notifies the author |
| POST / DELETE | `/posts/:id/save` | 🔒 | `{ saved }` |
| GET | `/posts/:id/comments` | 🔓 | Oldest first, paginated |
| POST | `/posts/:id/comments` | 🔒 | `{ text }` → `201 { comment }`; notifies the author |
| DELETE | `/posts/:id/comments/:commentId` | 🔒 | Comment author or post author |

`Post` shape:

```json
{ "id": "…", "author": { "id", "username", "displayName", "avatarUrl", "isOnline" },
  "text": "Glass skin #skincare", "images": [{ "url": "/uploads/a.jpg" }], "category": "cosmetics",
  "tags": ["skincare"], "products": [Product], "likesCount": 3, "commentsCount": 1, "savesCount": 0,
  "liked": false, "saved": true, "createdAt": "…", "updatedAt": "…" }
```

## Uploads

`POST /uploads` 🔒 — `multipart/form-data`, field `images` (≤ 4 files, ≤ 8 MB each, `image/*`) → `201 { items: [{ url, publicId? }] }`.
URLs are absolute Cloudinary URLs or `/uploads/<file>` relative to the API origin. Use the returned objects in post/product `images` or `avatarUrl`.

## Chat (REST)

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/chat/conversations` | 🔒 | `{ items: Conversation[] }` sorted by last activity |
| POST | `/chat/conversations` | 🔒 | `{ userId }` → `{ conversation }` (get-or-create one-to-one) |
| GET | `/chat/conversations/:id` | 🔒 participant | `{ conversation }` |
| GET | `/chat/conversations/:id/messages` | 🔒 participant | Newest first, paginated |
| POST | `/chat/conversations/:id/messages` | 🔒 participant | `{ text?, imageUrl? }` → `201 { message }` (also broadcast over Socket.io) |
| POST | `/chat/conversations/:id/read` | 🔒 participant | Marks incoming messages read |
| GET | `/chat/unread-count` | 🔒 | `{ count }` |

`Conversation`: `{ id, participants, otherUser, lastMessage: { text, sender, createdAt } | null, lastMessageAt, unreadCount }`
`Message`: `{ id, conversation, sender, text, imageUrl, readAt, createdAt }`

## Notifications

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/notifications` | 🔒 | Paginated: `{ id, type: like\|comment\|follow\|message, actor, post, conversation, text, read, createdAt }` |
| GET | `/notifications/unread-count` | 🔒 | `{ count }` of unread non-message notifications (messages are counted by `/chat/unread-count`) |
| POST | `/notifications/read-all` | 🔒 | `{ ok }` |
| POST | `/notifications/:id/read` | 🔒 | `{ ok }` |

## Products (commerce layer)

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/products?q=&category=&cursor=&limit=` | 🔓 | Active products, newest first |
| POST | `/products` | 🔒 | `{ title, price, currency?, description?, images?, category?, affiliateUrl?, stock?, isActive? }` → `201 { product }` |
| GET | `/products/:id` | — | `{ product }` |
| PATCH | `/products/:id` | 🔒 seller | Partial update → `{ product }` |
| DELETE | `/products/:id` | 🔒 seller | `{ ok }` |

## Misc

- `GET /api/health` → `{ ok, time, storage: "local" | "cloudinary" }`
- `GET /uploads/<file>` — locally stored images (dev / no Cloudinary).

## Socket.io

Connect to the API origin with the JWT:

```js
const socket = io('http://localhost:4000', { auth: { token } })
```

Invalid/missing tokens are rejected with a `connect_error`. Each socket joins the room `user:<userId>`.

| Direction | Event | Payload | Notes |
| --- | --- | --- | --- |
| client → server | `message:send` | `{ conversationId, text?, imageUrl? }`, ack `({ ok, message } \| { ok: false, error })` | Persists + broadcasts |
| client → server | `message:read` | `{ conversationId }`, ack | Marks incoming messages read |
| client → server | `typing:start` / `typing:stop` | `{ conversationId }` | Relayed to the other participant |
| client → server | `presence:query` | `{ userIds: [] }`, ack `({ [userId]: boolean })` | |
| server → client | `message:new` | `{ message, conversation }` | To both participants (all their devices) |
| server → client | `message:read` | `{ conversationId, readerId, readAt }` | To the sender → "Seen" |
| server → client | `typing` | `{ conversationId, userId, isTyping }` | |
| server → client | `presence` | `{ userId, online, lastSeenAt? }` | Broadcast on first connect / last disconnect |
| server → client | `notification:new` | Notification | Likes, comments, follows, messages |
