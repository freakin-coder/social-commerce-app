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
const { suggestAttributes } = require('../services/autotag');
const { getPack } = require('../config/domainPacks');
const env = require('../config/env');
const { parseCsv, normalizeRow } = require('../utils/csv');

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
  compatibility: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  brand: z.string().trim().max(60).default(''),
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
    compatibility: lower(req.body.compatibility),
    seller: req.user._id,
  });
  await product.populate('seller', 'username displayName avatarUrl');
  vectorIndex.embedProduct(product._id).catch(() => {});
  res.status(201).json({ product: serializeProduct(product) });
});

const importSchema = z
  .object({
    products: z.array(z.record(z.string(), z.unknown())).max(200).optional(),
    csv: z.string().max(2_000_000).optional(),
    autoTag: z.boolean().default(true),
  })
  .refine((b) => (b.products?.length ?? 0) > 0 || Boolean(b.csv?.trim()), { message: 'Provide products[] or csv' });

// Bulk catalog import for client onboarding: JSON array or CSV text. Missing
// domain attributes (skinTypes, ingredients, …) are auto-tagged by the local
// SLM when autoTag is on; client-supplied values always win.
router.post('/import', requireAuth, validate(importSchema), async (req, res) => {
  const pack = getPack(env.ollama.domain);
  let rows = req.body.products ? req.body.products.map(normalizeRow) : parseCsv(req.body.csv).map(normalizeRow);
  rows = rows.filter((r) => r.title);
  if (!rows.length) throw new HttpError(400, 'No valid product rows found (each needs a title)');

  const imported = [];
  const errors = [];
  let tagged = 0;

  for (const [i, row] of rows.entries()) {
    try {
      const attrs = {};
      for (const f of pack.attributeFields) {
        const fv = row[f] ?? row[f.toLowerCase()];
        if (Array.isArray(fv) && fv.length) attrs[f] = fv;
        else if (typeof fv === 'string' && fv.trim()) attrs[f] = fv.split(/[|,;]/).map((s) => s.trim()).filter(Boolean);
      }
      if (req.body.autoTag) {
        const suggested = await suggestAttributes({ title: row.title, description: row.description || '', category: row.category || '' }, pack);
        for (const f of pack.attributeFields) {
          if (!attrs[f]?.length && suggested[f]?.length) {
            attrs[f] = suggested[f];
            tagged++;
          }
        }
      }
      const product = await Product.create({
        seller: req.user._id,
        title: String(row.title).slice(0, 120),
        description: String(row.description || '').slice(0, 4000),
        price: Number(row.price) || 0,
        currency: String(row.currency || 'USD').toUpperCase().slice(0, 3),
        images: row.imageurl ? [{ url: String(row.imageurl) }] : [],
        category: String(row.category || '').toLowerCase().slice(0, 40),
        affiliateUrl: String(row.affiliateurl || row.affiliate_url || '').slice(0, 500),
        stock: Math.max(0, parseInt(row.stock, 10) || 0),
        brand: String(row.brand || '').slice(0, 60),
        ...attrs,
      });
      vectorIndex.embedProduct(product._id).catch(() => {});
      imported.push(serializeProduct(product));
    } catch (err) {
      errors.push({ row: i + 1, title: row.title, error: err.message });
    }
  }

  res.status(201).json({ imported: imported.length, tagged, errors, products: imported });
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
  if (sent.compatibility !== undefined) product.compatibility = sent.compatibility.map((s) => String(s).toLowerCase());
  await product.save();
  await product.populate('seller', 'username displayName avatarUrl');
  vectorIndex.embedProduct(product._id).catch(() => {});
  if (product.isActive === false) vectorIndex.removeEntry(product._id);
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
