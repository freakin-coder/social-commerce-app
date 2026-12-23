const { Like, Save, Follow } = require('../models');
const { isOnline } = require('./realtime');

const userSummary = (u) =>
  u && u._id
    ? {
        id: String(u._id),
        username: u.username,
        displayName: u.displayName || '',
        avatarUrl: u.avatarUrl || '',
        isOnline: isOnline(u._id),
      }
    : null;

function serializeUser(user, extra = {}) {
  return { ...user.toPublic(), isOnline: isOnline(user._id), ...extra };
}

function serializeProduct(p) {
  return {
    id: String(p._id),
    seller: p.seller && p.seller._id ? userSummary(p.seller) : String(p.seller),
    title: p.title,
    description: p.description,
    price: p.price,
    currency: p.currency,
    images: p.images,
    category: p.category,
    skinTypes: p.skinTypes || [],
    ingredients: p.ingredients || [],
    compatibility: p.compatibility || [],
    brand: p.brand || '',
    affiliateUrl: p.affiliateUrl,
    stock: p.stock,
    isActive: p.isActive,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

// Serialize posts with viewer-specific liked/saved flags in two batched queries.
async function serializePosts(posts, viewerId) {
  let liked = new Set();
  let saved = new Set();
  if (viewerId && posts.length) {
    const ids = posts.map((p) => p._id);
    const [likes, saves] = await Promise.all([
      Like.find({ user: viewerId, post: { $in: ids } }, 'post').lean(),
      Save.find({ user: viewerId, post: { $in: ids } }, 'post').lean(),
    ]);
    liked = new Set(likes.map((l) => String(l.post)));
    saved = new Set(saves.map((s) => String(s.post)));
  }
  return posts.map((p) => ({
    id: String(p._id),
    author: userSummary(p.author),
    text: p.text,
    images: p.images,
    category: p.category,
    tags: p.tags,
    products: (p.products || []).filter((x) => x && x._id).map(serializeProduct),
    likesCount: p.likesCount,
    commentsCount: p.commentsCount,
    savesCount: p.savesCount,
    liked: liked.has(String(p._id)),
    saved: saved.has(String(p._id)),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));
}

const serializeComment = (c) => ({
  id: String(c._id),
  post: String(c.post),
  author: userSummary(c.author),
  text: c.text,
  createdAt: c.createdAt,
});

const serializeMessage = (m) => ({
  id: String(m._id),
  conversation: String(m.conversation),
  sender: String(m.sender._id || m.sender),
  text: m.text,
  imageUrl: m.imageUrl,
  readAt: m.readAt || null,
  createdAt: m.createdAt,
});

function serializeConversation(c, viewerId) {
  const other = (c.participants || []).find((p) => String(p._id || p) !== String(viewerId));
  return {
    id: String(c._id),
    participants: (c.participants || []).map(userSummary),
    otherUser: userSummary(other),
    lastMessage: c.lastMessage && c.lastMessage.createdAt ? { ...c.lastMessage, sender: String(c.lastMessage.sender) } : null,
    lastMessageAt: c.lastMessageAt,
    unreadCount: (c.unread && (c.unread.get ? c.unread.get(String(viewerId)) : c.unread[String(viewerId)])) || 0,
  };
}

const serializeNotification = (n) => ({
  id: String(n._id),
  type: n.type,
  actor: userSummary(n.actor),
  post: n.post ? String(n.post._id || n.post) : null,
  conversation: n.conversation ? String(n.conversation) : null,
  text: n.text,
  read: n.read,
  createdAt: n.createdAt,
});

async function followingSet(viewerId, userIds) {
  if (!viewerId || !userIds.length) return new Set();
  const rows = await Follow.find({ follower: viewerId, following: { $in: userIds } }, 'following').lean();
  return new Set(rows.map((r) => String(r.following)));
}

module.exports = {
  userSummary,
  serializeUser,
  serializePosts,
  serializeProduct,
  serializeComment,
  serializeMessage,
  serializeConversation,
  serializeNotification,
  followingSet,
};
