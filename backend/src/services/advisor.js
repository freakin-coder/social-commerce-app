const env = require('../config/env');
const { getPack } = require('../config/domainPacks');
const { Product, Follow } = require('../models');
const { serializeProduct } = require('./serializers');
const vectorIndex = require('./vectorIndex');

// AI product advisor: keyword-scored catalog retrieval (RAG-lite) + a local
// SLM (Ollama) that explains the matches in the domain's consultant voice.
// Domain-specific vocabulary, attributes, weights and persona live in
// config/domainPacks.js — adding a vertical is a config change, not a rewrite.

const pack = getPack(env.ollama.domain);
const W = pack.weights;

const STOPWORDS = new Set(
  ('the a an and or for to of in on with my me i is are was were be been do does did have has had what which who how why when where can could should would will please want need like get give some any best good top recommend recommendation suggested suggest advice help tell about use using used skin care product products').split(' ')
);

function tokenize(text) {
  return [...new Set(String(text).toLowerCase().split(/[^a-z0-9+#]+/).filter((t) => t.length > 2 && !STOPWORDS.has(t)))];
}

// Word-boundary matching: "car" must not match "scars", "oil" must not match
// inside unrelated words. Regexes are cached since catalogs are scanned often.
const boundaryCache = new Map();
function containsTerm(text, term) {
  if (!term) return false;
  let re = boundaryCache.get(term);
  if (!re) {
    re = new RegExp(`(^|[^a-z0-9])${String(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
    boundaryCache.set(term, re);
  }
  return re.test(text);
}

function attributeText(p) {
  return pack.attributeFields
    .map((f) => {
      const v = p[f];
      return Array.isArray(v) ? v.join(' ') : String(v || '');
    })
    .join(' ');
}

function fieldText(p) {
  return [p.title, p.description, p.category, p.brand, attributeText(p)].filter(Boolean).join(' ').toLowerCase();
}

function keywordScore(p, { tokens, terms, followedSellers }) {
  const title = p.title.toLowerCase();
  const category = (p.category || '').toLowerCase();
  const brand = (p.brand || '').toLowerCase();
  const attrs = attributeText(p).toLowerCase();
  const desc = (p.description || '').toLowerCase();
  const all = fieldText(p);

  let score = 0;
  for (const t of tokens) {
    if (containsTerm(title, t)) score += W.title;
    if (containsTerm(brand, t)) score += W.attribute;
    if (containsTerm(category, t)) score += W.category;
    if (containsTerm(attrs, t)) score += W.attribute;
    if (containsTerm(desc, t)) score += W.description;
  }
  for (const term of terms) {
    if (containsTerm(attrs, term)) score += W.termAttribute;
    else if (containsTerm(all, term)) score += W.termAnywhere;
  }
  // Follow boost is a tiebreaker only — it must not create matches out of nothing.
  if (score > 0 && followedSellers.has(String(p.seller?._id || p.seller))) score += W.follow;
  if (p.stock <= 0) score += W.outOfStock;
  return score;
}

// Hybrid retrieval: deterministic keyword scoring over the catalog, boosted by
// dense-vector similarity so semantically-related products surface even when
// the wording differs. The LLM only phrases the result; it never picks products.
async function matchProducts(userId, message) {
  const tokens = tokenize(message);
  const lower = String(message).toLowerCase();
  const matched = pack.terms.filter((t) => containsTerm(lower, t));
  const terms = [...new Set([...matched, ...matched.flatMap((t) => pack.synonyms?.[t] || [])])];

  const [products, follows] = await Promise.all([
    Product.find({ isActive: true }).limit(300).populate('seller', 'username displayName avatarUrl'),
    userId ? Follow.find({ follower: userId }).select('following').lean() : Promise.resolve([]),
  ]);
  const followedSellers = new Set(follows.map((f) => String(f.following)));
  const ctx = { tokens, terms, followedSellers };

  const byId = new Map();
  for (const p of products) {
    const kw = keywordScore(p, ctx);
    byId.set(String(p._id), { product: p, score: kw, kw, sim: 0 });
  }

  // Semantic candidates: merged in even when keywords missed entirely. The
  // vector score only *ranks* — it qualifies a product on its own only at a
  // very high similarity, otherwise noisy near-matches sneak through.
  try {
    const vectorHits = await vectorIndex.search(message, 15);
    for (const { product: p, score: sim } of vectorHits) {
      const id = String(p._id);
      const boost = Math.round(sim * W.vector);
      const existing = byId.get(id);
      if (existing) {
        existing.score += boost;
        existing.sim = Math.max(existing.sim, sim);
      } else {
        const kw = keywordScore(p, ctx);
        byId.set(id, { product: p, score: kw + boost, kw, sim });
      }
    }
  } catch {
    // Embeddings unavailable (Ollama down / not generated yet) — keyword-only.
  }

  return [...byId.values()].sort((a, b) => b.score - a.score).slice(0, 6);
}

function catalogBlock(matches) {
  if (!matches.length) return '(no products in the catalog match this request)';
  return matches
    .map(({ product: p }) => {
      const seller = p.seller?.username ? ` by @${p.seller.username}` : '';
      const meta = [
        p.category && `category: ${p.category}`,
        ...pack.attributeFields.filter((f) => p[f]?.length).map((f) => `${f}: ${p[f].join(', ')}`),
        p.stock <= 0 && 'OUT OF STOCK',
      ].filter(Boolean).join(' | ');
      const desc = (p.description || '').replace(/\s+/g, ' ').slice(0, 160);
      return `- ${p.title}${seller} | ${p.price} ${p.currency} | ${meta}${desc ? ` | ${desc}` : ''}`;
    })
    .join('\n');
}

async function ollamaChat(messages) {
  const res = await fetch(`${env.ollama.url}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.ollama.model,
      messages,
      stream: false,
      options: { temperature: 0.4, num_predict: 350 },
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
  const data = await res.json();
  return (data.message?.content || '').trim();
}

async function advisorStatus() {
  if (!env.ollama.enabled) return { enabled: false, model: env.ollama.model, domain: pack.name, reachable: false };
  try {
    const res = await fetch(`${env.ollama.url}/api/tags`, { signal: AbortSignal.timeout(4000) });
    const data = res.ok ? await res.json() : {};
    const models = (data.models || []).map((m) => m.name);
    return {
      enabled: true,
      model: env.ollama.model,
      domain: pack.name,
      reachable: true,
      modelAvailable: models.includes(env.ollama.model) || models.includes(env.ollama.model.split(':')[0]),
      models,
    };
  } catch {
    return { enabled: true, model: env.ollama.model, domain: pack.name, reachable: false, modelAvailable: false };
  }
}

// Pick which matches reach the prompt/UI: in-stock preferred, then only items
// clearing the pack's relevance threshold. Exported for the eval harness.
function selectShown(matches) {
  const inStock = matches.filter(({ product: p }) => p.stock > 0);
  const pool = inStock.length ? inStock : matches;
  // Qualify on combined score, but require keyword evidence or a very strong
  // semantic match — embeddings alone are too noisy to recommend by themselves.
  const strong = pool.filter(
    (m) => m.score >= pack.matchThreshold && ((m.kw ?? m.score) > 0 || (m.sim ?? 0) >= pack.semanticThreshold)
  );
  return strong.slice(0, pack.maxProducts);
}

async function chat({ message, history = [], userId }) {
  const matches = await matchProducts(userId, message);
  const shown = selectShown(matches);

  const userMsg = `${message}\n\n--- PRODUCT CATALOG (matches for this request, best first) ---\n${catalogBlock(shown)}\n--- END CATALOG ---`;

  const prior = history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));

  let reply;
  let llm = false;
  if (env.ollama.enabled) {
    try {
      reply = await ollamaChat([{ role: 'system', content: pack.systemPrompt }, ...prior, { role: 'user', content: userMsg }]);
      llm = true;
    } catch {
      llm = false;
    }
  }
  if (!reply) {
    const names = shown.map(({ product: p }) => `**${p.title}**`).join(', ');
    reply = names
      ? `Here are my top picks for you: ${names}. Tell me more about what you need and I can narrow it down.`
      : 'I could not find matching products in the catalog for that. Tell me what you are looking for and I will check again.';
  }

  return {
    reply,
    llm,
    model: env.ollama.model,
    domain: pack.name,
    products: shown.map(({ product: p }) => serializeProduct(p)),
  };
}

module.exports = { chat, advisorStatus, matchProducts, selectShown, pack };
