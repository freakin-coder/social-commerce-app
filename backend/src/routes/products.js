const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { Product } = require('../models');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { HttpError } = require('../utils/httpError');
const { validate } = require('../utils/validate');
const { parseCursor, buildPage } = require('../utils/pagination');
const { serializeProduct } = require('../services/serializers');
const { releaseImages } = require('../services/storage');
const vectorIndex = require('../services/vectorIndex');

const router = express.Router();

const imageSchema = z.object({ url: z.string().min(1).max(500), publicId: z.string().max(300).optional() });
const productSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: z.string().max(4000).default(''),
  price: z.coerce.number().min(0, 'Price must be >= 0'),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/, 'Currency must be a 3-letter code like USD').toUpperCase().default('USD'),
  images: z.array(imageSchema).max(6).default([]),
  category: z.string().trim().max(40).default(''),
  skinTypes: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  ingredients: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  affiliateUrl: z.union([z.string().trim().url('Affiliate link must be a URL').max(500), z.literal('')]).default(''),
  stock: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

async function loadProduct(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Product not found');
  const product = await Product.findById(id);
  if (!product) throw new HttpError(404, 'Product not found');
  return product;
}

router.get('/', optionalAuth, async (req, res) => {
  const { limit, cursorFilter } = parseCursor(req.query, { defaultLimit: 20 });
  const filter = { isActive: true, ...cursorFilter };
  if (req.query.category) filter.category = String(req.query.category).toLowerCase();
  if (req.query.q) filter.title = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const products = await Product.find(filter).sort({ _id: -1 }).limit(limit + 1).populate('seller', 'username displayName avatarUrl');
  const page = buildPage(products, limit);
  res.json({ items: page.items.map(serializeProduct), nextCursor: page.nextCursor });
});

router.post('/', requireAuth, validate(productSchema), async (req, res) => {
  const lower = (arr = []) => arr.map((s) => String(s).toLowerCase());
  const product = await Product.create({
    ...req.body,
    category: req.body.category.toLowerCase(),
    skinTypes: lower(req.body.skinTypes),
    ingredients: lower(req.body.ingredients),
    seller: req.user._id,
  });
  await product.populate('seller', 'username displayName avatarUrl');
  vectorIndex.embedProduct(product._id).catch(() => {});
  res.status(201).json({ product: serializeProduct(product) });
});

router.get('/:id', async (req, res) => {
  const product = await loadProduct(req.params.id);
  await product.populate('seller', 'username displayName avatarUrl');
  res.json({ product: serializeProduct(product) });
});

router.patch('/:id', requireAuth, validate(productSchema.partial()), async (req, res) => {
  const product = await loadProduct(req.params.id);
  if (!product.seller.equals(req.user._id)) throw new HttpError(403, 'You can only edit your own products');
  // partial() keeps defaults; only apply keys the client actually sent
  const sent = Object.fromEntries(Object.entries(req.body).filter(([k]) => k in (req.rawBody || {})));
  Object.assign(product, sent);
  if (sent.category !== undefined) product.category = sent.category.toLowerCase();
  if (sent.skinTypes !== undefined) product.skinTypes = sent.skinTypes.map((s) => String(s).toLowerCase());
  if (sent.ingredients !== undefined) product.ingredients = sent.ingredients.map((s) => String(s).toLowerCase());
  await product.save();
  await product.populate('seller', 'username displayName avatarUrl');
  vectorIndex.embedProduct(product._id).catch(() => {});
  res.json({ product: serializeProduct(product) });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const product = await loadProduct(req.params.id);
  if (!product.seller.equals(req.user._id)) throw new HttpError(403, 'You can only delete your own products');
  await product.deleteOne();
  await releaseImages(product.images);
  vectorIndex.removeEntry(product._id);
  res.json({ ok: true });
});

module.exports = router;
