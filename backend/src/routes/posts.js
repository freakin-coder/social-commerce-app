const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { Post, Like, Save, Comment, Follow, User, Product } = require('../models');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { HttpError } = require('../utils/httpError');
const { validate } = require('../utils/validate');
const { parseCursor, buildPage } = require('../utils/pagination');
const { serializePosts, serializeComment } = require('../services/serializers');
const { notify } = require('../services/notify');
const { releaseImages } = require('../services/storage');

const router = express.Router();

const AUTHOR_FIELDS = 'username displayName avatarUrl';
const populatePost = (q) => q.populate('author', AUTHOR_FIELDS).populate('products');

const extractTags = (text = '') => [...new Set((text.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.slice(1).toLowerCase()))].slice(0, 20);

const imageSchema = z.object({ url: z.string().min(1).max(500), publicId: z.string().max(300).optional() });
const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');

const postSchema = z
  .object({
    text: z.string().max(2000).default(''),
    images: z.array(imageSchema).max(4).default([]),
    category: z.string().trim().max(40).default(''),
    products: z.array(objectId).max(10).default([]),
  })
  .refine((p) => p.text.trim() || p.images.length, 'A post needs text or at least one image');

const postUpdateSchema = z.object({
  text: z.string().max(2000).optional(),
  images: z.array(imageSchema).max(4).optional(),
  category: z.string().trim().max(40).optional(),
  products: z.array(objectId).max(10).optional(),
});

async function loadPost(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Post not found');
  const post = await Post.findById(id);
  if (!post) throw new HttpError(404, 'Post not found');
  return post;
}

async function assertProductsExist(productIds) {
  if (!productIds?.length) return;
  const count = await Product.countDocuments({ _id: { $in: productIds } });
  if (count !== productIds.length) throw new HttpError(400, 'One or more products do not exist');
}

async function respondWithPost(res, postId, viewerId, status = 200) {
  const post = await populatePost(Post.findById(postId));
  const [serialized] = await serializePosts([post], viewerId);
  res.status(status).json({ post: serialized });
}

// GET /api/posts?scope=all|following&category=&tag=&cursor=&limit=
router.get('/', optionalAuth, async (req, res) => {
  const { limit, cursorFilter } = parseCursor(req.query);
  const filter = { ...cursorFilter };
  if (req.query.category) filter.category = String(req.query.category).toLowerCase();
  if (req.query.tag) filter.tags = String(req.query.tag).toLowerCase();
  if (req.query.q) filter.text = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.scope === 'following') {
    if (!req.user) throw new HttpError(401, 'Authentication required');
    const follows = await Follow.find({ follower: req.user._id }, 'following').lean();
    filter.author = { $in: [req.user._id, ...follows.map((f) => f.following)] };
  }
  const posts = await populatePost(Post.find(filter).sort({ _id: -1 }).limit(limit + 1));
  const page = buildPage(posts, limit);
  res.json({ items: await serializePosts(page.items, req.user?._id), nextCursor: page.nextCursor });
});

// GET /api/posts/saved — the current user's bookmarks
router.get('/saved', requireAuth, async (req, res) => {
  const { limit, cursorFilter } = parseCursor(req.query, { defaultLimit: 12 });
  const saves = await Save.find({ user: req.user._id, ...cursorFilter })
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate({ path: 'post', populate: [{ path: 'author', select: AUTHOR_FIELDS }, { path: 'products' }] });
  const page = buildPage(saves, limit);
  const posts = page.items.map((s) => s.post).filter(Boolean);
  res.json({ items: await serializePosts(posts, req.user._id), nextCursor: page.nextCursor });
});

router.post('/', requireAuth, validate(postSchema), async (req, res) => {
  const { text, images, category, products } = req.body;
  await assertProductsExist(products);
  const post = await Post.create({
    author: req.user._id,
    text,
    images,
    category: category.toLowerCase(),
    products,
    tags: extractTags(text),
  });
  await User.updateOne({ _id: req.user._id }, { $inc: { postsCount: 1 } });
  await respondWithPost(res, post._id, req.user._id, 201);
});

router.get('/:id', optionalAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  await respondWithPost(res, post._id, req.user?._id);
});

router.patch('/:id', requireAuth, validate(postUpdateSchema), async (req, res) => {
  const post = await loadPost(req.params.id);
  if (!post.author.equals(req.user._id)) throw new HttpError(403, 'You can only edit your own posts');
  const { text, images, category, products } = req.body;
  if (text !== undefined) {
    post.text = text;
    post.tags = extractTags(text);
  }
  let removedImages = [];
  if (images !== undefined) {
    const keep = new Set(images.map((i) => i.publicId).filter(Boolean));
    removedImages = post.images.filter((i) => i.publicId && !keep.has(i.publicId)).map((i) => ({ url: i.url, publicId: i.publicId }));
    post.images = images;
  }
  if (category !== undefined) post.category = category.toLowerCase();
  if (products !== undefined) {
    await assertProductsExist(products);
    post.products = products;
  }
  if (!post.text.trim() && !post.images.length) throw new HttpError(400, 'A post needs text or at least one image');
  await post.save();
  await releaseImages(removedImages);
  await respondWithPost(res, post._id, req.user._id);
});

router.delete('/:id', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  if (!post.author.equals(req.user._id)) throw new HttpError(403, 'You can only delete your own posts');
  await Promise.all([
    Post.deleteOne({ _id: post._id }),
    Like.deleteMany({ post: post._id }),
    Save.deleteMany({ post: post._id }),
    Comment.deleteMany({ post: post._id }),
    User.updateOne({ _id: req.user._id }, { $inc: { postsCount: -1 } }),
  ]);
  await releaseImages(post.images);
  res.json({ ok: true });
});

// Likes
router.post('/:id/like', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const r = await Like.updateOne({ user: req.user._id, post: post._id }, { $setOnInsert: { user: req.user._id, post: post._id } }, { upsert: true });
  if (r.upsertedCount) {
    await Post.updateOne({ _id: post._id }, { $inc: { likesCount: 1 } });
    await notify({ recipient: post.author, actor: req.user, type: 'like', post: post._id, text: post.text.slice(0, 80) });
  }
  const fresh = await Post.findById(post._id, 'likesCount').lean();
  res.json({ liked: true, likesCount: fresh.likesCount });
});

router.delete('/:id/like', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const r = await Like.deleteOne({ user: req.user._id, post: post._id });
  if (r.deletedCount) await Post.updateOne({ _id: post._id }, { $inc: { likesCount: -1 } });
  const fresh = await Post.findById(post._id, 'likesCount').lean();
  res.json({ liked: false, likesCount: fresh.likesCount });
});

// Saves / bookmarks
router.post('/:id/save', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const r = await Save.updateOne({ user: req.user._id, post: post._id }, { $setOnInsert: { user: req.user._id, post: post._id } }, { upsert: true });
  if (r.upsertedCount) await Post.updateOne({ _id: post._id }, { $inc: { savesCount: 1 } });
  res.json({ saved: true });
});

router.delete('/:id/save', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const r = await Save.deleteOne({ user: req.user._id, post: post._id });
  if (r.deletedCount) await Post.updateOne({ _id: post._id }, { $inc: { savesCount: -1 } });
  res.json({ saved: false });
});

// Comments (oldest first, cursor = last comment id seen)
router.get('/:id/comments', optionalAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
  const filter = { post: post._id };
  if (req.query.cursor && mongoose.isValidObjectId(req.query.cursor)) filter._id = { $gt: req.query.cursor };
  const comments = await Comment.find(filter).sort({ _id: 1 }).limit(limit + 1).populate('author', AUTHOR_FIELDS);
  const hasMore = comments.length > limit;
  const items = hasMore ? comments.slice(0, limit) : comments;
  res.json({ items: items.map(serializeComment), nextCursor: hasMore ? String(items[items.length - 1]._id) : null });
});

router.post('/:id/comments', requireAuth, validate(z.object({ text: z.string().trim().min(1, 'Comment cannot be empty').max(1000) })), async (req, res) => {
  const post = await loadPost(req.params.id);
  const comment = await Comment.create({ post: post._id, author: req.user._id, text: req.body.text });
  await Post.updateOne({ _id: post._id }, { $inc: { commentsCount: 1 } });
  await comment.populate('author', AUTHOR_FIELDS);
  await notify({ recipient: post.author, actor: req.user, type: 'comment', post: post._id, text: req.body.text.slice(0, 80) });
  res.status(201).json({ comment: serializeComment(comment) });
});

router.delete('/:id/comments/:commentId', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const comment = await Comment.findOne({ _id: req.params.commentId, post: post._id });
  if (!comment) throw new HttpError(404, 'Comment not found');
  if (!comment.author.equals(req.user._id) && !post.author.equals(req.user._id)) throw new HttpError(403, 'Not allowed');
  await comment.deleteOne();
  await Post.updateOne({ _id: post._id }, { $inc: { commentsCount: -1 } });
  res.json({ ok: true });
});

module.exports = router;
