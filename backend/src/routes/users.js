const express = require('express');
const { z } = require('zod');
const { User, Follow, Post, Product } = require('../models');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { HttpError } = require('../utils/httpError');
const { validate } = require('../utils/validate');
const { parseCursor, buildPage } = require('../utils/pagination');
const { serializeUser, serializePosts, serializeProduct, userSummary, followingSet } = require('../services/serializers');
const { notify } = require('../services/notify');
const { onlineUserIds } = require('../services/realtime');

const router = express.Router();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findByUsername(username) {
  const user = await User.findOne({ username: String(username).toLowerCase() });
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

// GET /api/users?q=  — search users by username/display name
router.get('/', optionalAuth, async (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = q ? { $or: [{ username: new RegExp(escapeRegex(q), 'i') }, { displayName: new RegExp(escapeRegex(q), 'i') }] } : {};
  if (req.user) filter._id = { $ne: req.user._id };
  const users = await User.find(filter).sort({ followersCount: -1, _id: -1 }).limit(Math.min(parseInt(req.query.limit, 10) || 20, 50));
  const following = await followingSet(req.user?._id, users.map((u) => u._id));
  res.json({ items: users.map((u) => serializeUser(u, { isFollowing: following.has(String(u._id)) })) });
});

router.get('/online', requireAuth, (_req, res) => res.json({ userIds: onlineUserIds() }));

const profileSchema = z.object({
  displayName: z.string().trim().max(60).optional(),
  bio: z.string().max(300).optional(),
  avatarUrl: z.string().max(500).optional(),
  website: z.string().trim().max(200).optional(),
  category: z.string().trim().max(40).optional(),
  role: z.enum(['user', 'creator', 'seller']).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,30}$/, 'Username must be 3-30 chars: letters, numbers, _ or .')
    .optional(),
});

router.patch('/me', requireAuth, validate(profileSchema), async (req, res) => {
  if (req.body.username && req.body.username !== req.user.username) {
    if (await User.exists({ username: req.body.username })) throw new HttpError(409, 'Username already taken');
  }
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ user: serializeUser(req.user, { email: req.user.email }) });
});

router.get('/:username', optionalAuth, async (req, res) => {
  const user = await findByUsername(req.params.username);
  const isFollowing = req.user ? Boolean(await Follow.exists({ follower: req.user._id, following: user._id })) : false;
  const followsYou = req.user ? Boolean(await Follow.exists({ follower: user._id, following: req.user._id })) : false;
  res.json({ user: serializeUser(user, { isFollowing, followsYou, isMe: req.user ? req.user._id.equals(user._id) : false }) });
});

router.get('/:username/posts', optionalAuth, async (req, res) => {
  const user = await findByUsername(req.params.username);
  const { limit, cursorFilter } = parseCursor(req.query, { defaultLimit: 12 });
  const posts = await Post.find({ author: user._id, ...cursorFilter })
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate('author', 'username displayName avatarUrl')
    .populate('products');
  const page = buildPage(posts, limit);
  res.json({ items: await serializePosts(page.items, req.user?._id), nextCursor: page.nextCursor });
});

router.get('/:username/products', optionalAuth, async (req, res) => {
  const user = await findByUsername(req.params.username);
  const isOwner = req.user && req.user._id.equals(user._id);
  const products = await Product.find({ seller: user._id, ...(isOwner ? {} : { isActive: true }) })
    .sort({ _id: -1 })
    .populate('seller', 'username displayName avatarUrl');
  res.json({ items: products.map(serializeProduct) });
});

async function listFollows(req, res, direction) {
  const user = await findByUsername(req.params.username);
  const { limit, cursorFilter } = parseCursor(req.query, { defaultLimit: 20 });
  const field = direction === 'followers' ? 'follower' : 'following';
  const key = direction === 'followers' ? 'following' : 'follower';
  const rows = await Follow.find({ [key]: user._id, ...cursorFilter })
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate(field, 'username displayName avatarUrl bio');
  const page = buildPage(rows, limit);
  const users = page.items.map((r) => r[field]).filter(Boolean);
  const following = await followingSet(req.user?._id, users.map((u) => u._id));
  res.json({
    items: users.map((u) => ({ ...userSummary(u), bio: u.bio, isFollowing: following.has(String(u._id)) })),
    nextCursor: page.nextCursor,
  });
}

router.get('/:username/followers', optionalAuth, (req, res) => listFollows(req, res, 'followers'));
router.get('/:username/following', optionalAuth, (req, res) => listFollows(req, res, 'following'));

router.post('/:username/follow', requireAuth, async (req, res) => {
  const target = await findByUsername(req.params.username);
  if (target._id.equals(req.user._id)) throw new HttpError(400, "You can't follow yourself");
  const result = await Follow.updateOne(
    { follower: req.user._id, following: target._id },
    { $setOnInsert: { follower: req.user._id, following: target._id } },
    { upsert: true }
  );
  if (result.upsertedCount) {
    await Promise.all([
      User.updateOne({ _id: target._id }, { $inc: { followersCount: 1 } }),
      User.updateOne({ _id: req.user._id }, { $inc: { followingCount: 1 } }),
    ]);
    await notify({ recipient: target._id, actor: req.user, type: 'follow' });
  }
  const fresh = await User.findById(target._id);
  res.json({ isFollowing: true, followersCount: fresh.followersCount });
});

router.delete('/:username/follow', requireAuth, async (req, res) => {
  const target = await findByUsername(req.params.username);
  const result = await Follow.deleteOne({ follower: req.user._id, following: target._id });
  if (result.deletedCount) {
    await Promise.all([
      User.updateOne({ _id: target._id }, { $inc: { followersCount: -1 } }),
      User.updateOne({ _id: req.user._id }, { $inc: { followingCount: -1 } }),
    ]);
  }
  const fresh = await User.findById(target._id);
  res.json({ isFollowing: false, followersCount: fresh.followersCount });
});

module.exports = router;
