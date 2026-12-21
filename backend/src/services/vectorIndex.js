const { Product } = require('../models');
const { embed, productText } = require('./embeddings');

// In-memory dense-vector index over Product.embedding.
//
// Brute-force cosine over a few thousand 768-dim vectors is a few ms in Node,
// so no vector DB is needed at this scale. The index is kept in sync by the
// product write routes (upsert/remove) and lazily loaded on first search.
// Swap for Qdrant/LanceDB if a catalog ever exceeds ~50k products.

let entries = null; // Map<productId, { vec: Float32Array, product: doc }>
let loading = null;

async function loadAll() {
  const docs = await Product.find({ isActive: true, embedding: { $exists: true, $ne: [] } })
    .limit(20000)
    .populate('seller', 'username displayName avatarUrl')
    .lean();
  const map = new Map();
  for (const p of docs) {
    if (Array.isArray(p.embedding) && p.embedding.length > 0) {
      map.set(String(p._id), { vec: Float32Array.from(p.embedding), product: p });
    }
  }
  entries = map;
  return map;
}

async function ensureLoaded() {
  if (entries) return entries;
  if (!loading) loading = loadAll().finally(() => (loading = null));
  return loading;
}

function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

// Returns [{ product, score }] sorted desc, score in [0,1].
async function search(queryText, k = 15) {
  const map = await ensureLoaded();
  if (!map.size) return [];
  const qvec = await embed(queryText);
  const q = Float32Array.from(qvec);
  const results = [];
  for (const [id, e] of map) results.push({ product: e.product, score: cosine(q, e.vec) });
  return results.sort((a, b) => b.score - a.score).slice(0, k);
}

// Generate + store an embedding for a product doc (fire-and-forget safe).
async function embedProduct(productId) {
  const p = await Product.findById(productId);
  if (!p || !p.isActive) return;
  const vec = await embed(productText(p));
  await Product.updateOne({ _id: p._id }, { $set: { embedding: vec } });
  if (entries?.has(String(p._id))) entries.get(String(p._id)).vec = Float32Array.from(vec);
}

function upsertEntry(product) {
  // Called after embedProduct stored the vector; refresh the cached doc too.
  if (entries?.has(String(product._id)) && product.embedding?.length) {
    entries.get(String(product._id)).vec = Float32Array.from(product.embedding);
  }
}

function removeEntry(productId) {
  entries?.delete(String(productId));
}

// Test/dev helper: drop the cache so the next search reloads from Mongo.
function invalidate() {
  entries = null;
}

module.exports = { search, embedProduct, upsertEntry, removeEntry, invalidate, ensureLoaded };
