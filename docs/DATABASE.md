# Database schema (MongoDB)

All collections have `createdAt` / `updatedAt` timestamps. Mongoose models live in `backend/src/models`.

```
User 1──* Post 1──* Comment         User *──* User   (Follow)
  │         │ *──* Product (tags)   User *──* Post   (Like, Save)
  │         └──────────────┐        User 1──* Product (shop)
  └──* Notification        │        Conversation (2 users) 1──* Message
```

## users

| Field | Type | Notes |
| --- | --- | --- |
| email | String | required, unique, lowercase |
| username | String | required, unique, lowercase, 3–30 |
| password | String | bcrypt hash, `select: false` |
| displayName, bio, avatarUrl, website | String | bio ≤ 300 |
| category | String | niche: cosmetics, fitness, fashion, food, marketplace, lifestyle… |
| role | `user` \| `creator` \| `seller` | |
| followersCount, followingCount, postsCount | Number | denormalised counters |
| lastSeenAt | Date | set on socket disconnect |
| resetPasswordTokenHash, resetPasswordExpiresAt | String, Date | `select: false` |

Indexes: unique `email`, unique `username`, text `{ username, displayName }`.

## follows

`follower → User`, `following → User`. Unique `{ follower, following }`; `{ following, createdAt }`.

## posts

| Field | Type | Notes |
| --- | --- | --- |
| author | ObjectId → User | indexed |
| text | String | ≤ 2000 |
| images | `[{ url, publicId? }]` | ≤ 4 |
| category | String | |
| tags | [String] | lowercase hashtags parsed from text, indexed |
| products | [ObjectId → Product] | commerce hook |
| likesCount, commentsCount, savesCount | Number | |

Indexes: `author`, `tags`, `createdAt`.

## likes / saves

`user → User`, `post → Post`. Unique `{ user, post }` (saves also `{ user, _id }` for the saved list).

## comments

`post → Post` (indexed), `author → User`, `text` (≤ 1000).

## conversations

| Field | Type | Notes |
| --- | --- | --- |
| participants | [ObjectId → User] | exactly 2 |
| participantsKey | String | sorted `"<idA>:<idB>"`, unique → one conversation per pair |
| lastMessage | `{ text, sender, createdAt }` | for the inbox preview |
| lastMessageAt | Date | indexed |
| unread | Map<userId, Number> | per-participant unread counter |

Index: `{ participants, lastMessageAt }`.

## messages

`conversation → Conversation`, `sender → User`, `text` (≤ 4000), `imageUrl`, `readAt` (null until read). Index `{ conversation, _id: -1 }`.

## notifications

`recipient → User`, `actor → User`, `type` (`like` | `comment` | `follow` | `message`), optional `post`, `conversation`, `text` preview, `read`. Indexes `{ recipient, _id: -1 }`, `{ recipient, read }`.

## products

| Field | Type | Notes |
| --- | --- | --- |
| seller | ObjectId → User | indexed |
| title | String | required, ≤ 120 |
| description | String | ≤ 4000 |
| price | Number | ≥ 0 |
| currency | String | ISO 4217, default `USD` |
| images | `[{ url, publicId? }]` | ≤ 6 |
| category | String | |
| affiliateUrl | String | external buy link |
| stock | Number | ≥ 0 |
| isActive | Boolean | hidden from listings when false |

Index: text `{ title, description }`.

## Planned (orders/checkout)

`orders { buyer, seller, items: [{ product, title, price, qty }], total, currency, status: pending|paid|shipped|delivered|cancelled, paymentProvider, paymentIntentId, shippingAddress }` — see [ARCHITECTURE.md](ARCHITECTURE.md#commerce-roadmap).
