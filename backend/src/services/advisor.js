const env = require('../config/env');
const { Product, Follow } = require('../models');
const { serializeProduct } = require('./serializers');

// AI beauty/product advisor: keyword-scored catalog retrieval (RAG-lite) + a
// local SLM (Ollama) that explains the matches in a beauty-consultant voice.
// The catalog is injected per request, so recommendations always reflect the
// live product data — no retraining needed when a brand's catalog changes.

const STOPWORDS = new Set(
  ('the a an and or for to of in on with my me i is are was were be been do does did have has had what which who how why when where can could should would will please want need like get give some any best good top recommend recommendation advice help tell about use using used skin care product products').split(' ')
);

// Beauty vocabulary: helps match user phrasing ("my skin is oily", "acne marks")
// to structured product attributes even when exact words differ.
const BEAUTY_TERMS = [
  'oily', 'dry', 'combination', 'sensitive', 'normal', 'acne', 'blemish', 'pimple',
  'pigmentation', 'dark spots', 'wrinkles', 'fine lines', 'aging', 'anti aging', 'anti-aging',
  'dull', 'glow', 'hydration', 'hydrating', 'moisture', 'spf', 'sunscreen', 'sunblock',
  'vitamin c', 'niacinamide', 'salicylic', 'glycolic', 'retinol', 'hyaluronic', 'ceramide',
  'fragrance free', 'vegan', 'cruelty free', 'organic', 'matte', 'dewy',
];

function tokenize(text) {
  return [...new Set(String(text).toLowerCase().split(/[^a-z0-9+#]+/).filter((t) => t.length > 2 && !STOPWORDS.has(t)))];
}

function fieldText(p) {
  return [p.title, p.description, p.category, ...(p.skinTypes || []), ...(p.ingredients || [])].join(' ').toLowerCase();
}

// Score active products against the user's message. Deterministic and cheap;
// the LLM is only used to phrase the recommendation, not to pick products.
async function matchProducts(userId, message) {
  const tokens = tokenize(message);
  const lower = String(message).toLowerCase();
  const terms = BEAUTY_TERMS.filter((t) => lower.includes(t));

  const [products, follows] = await Promise.all([
    Product.find({ isActive: true }).limit(300).populate('seller', 'username displayName avatarUrl'),
    userId ? Follow.find({ follower: userId }).select('following').lean() : Promise.resolve([]),
  ]);
  const followedSellers = new Set(follows.map((f) => String(f.following)));

  const scored = products.map((p) => {
    const title = p.title.toLowerCase();
    const category = (p.category || '').toLowerCase();
    const skinTypes = (p.skinTypes || []).join(' ');
    const ingredients = (p.ingredients || []).join(' ');
    const desc = (p.description || '').toLowerCase();
    const all = fieldText(p);

    let score = 0;
    for (const t of tokens) {
      if (title.includes(t)) score += 4;
      if (category.includes(t)) score += 3;
      if (skinTypes.includes(t)) score += 4;
      if (ingredients.includes(t)) score += 3;
      if (desc.includes(t)) score += 1;
    }
    for (const term of terms) {
      if (skinTypes.includes(term)) score += 6;
      else if (ingredients.includes(term)) score += 5;
      else if (all.includes(term)) score += 2;
    }
    // Follow boost is a tiebreaker only — it must not create matches out of nothing.
    if (score > 0 && followedSellers.has(String(p.seller?._id || p.seller))) score += 2;
    if (p.stock <= 0) score -= 2;
    return { product: p, score };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, 6);
}

function catalogBlock(matches) {
  if (!matches.length) return '(no products in the catalog match this request)';
  return matches
    .map(({ product: p, score }) => {
      const seller = p.seller?.username ? ` by @${p.seller.username}` : '';
      const meta = [
        p.category && `category: ${p.category}`,
        p.skinTypes?.length && `skin types: ${p.skinTypes.join(', ')}`,
        p.ingredients?.length && `ingredients: ${p.ingredients.join(', ')}`,
        p.stock <= 0 && 'OUT OF STOCK',
      ].filter(Boolean).join(' | ');
      const desc = (p.description || '').replace(/\s+/g, ' ').slice(0, 160);
      return `- id:${p._id} | ${p.title}${seller} | ${p.price} ${p.currency} | ${meta}${desc ? ` | ${desc}` : ''}`;
    })
    .join('\n');
}

const SYSTEM_PROMPT = `You are a friendly beauty and shopping advisor inside a social commerce app. You help customers find the right products.

Rules:
- Recommend ONLY products from the catalog provided in each message, by their exact titles. Never invent products, prices, or claims.
- Match products to the customer's stated skin type, concerns, and preferences. If they haven't shared skin type or concerns yet, ask ONE short clarifying question, but still suggest your best catalog matches.
- Keep replies short (under ~120 words), warm and confident, like a real beauty consultant. Mention product names and briefly why they fit (ingredient or skin-type reason).
- If nothing in the catalog fits, say so honestly and suggest what info would help.
- Do not give medical advice; for conditions like severe acne or rashes, suggest a dermatologist.`;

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
  if (!env.ollama.enabled) return { enabled: false, model: env.ollama.model, reachable: false };
  try {
    const res = await fetch(`${env.ollama.url}/api/tags`, { signal: AbortSignal.timeout(4000) });
    const data = res.ok ? await res.json() : {};
    const models = (data.models || []).map((m) => m.name);
    return { enabled: true, model: env.ollama.model, reachable: true, modelAvailable: models.includes(env.ollama.model) || models.includes(env.ollama.model.split(':')[0]), models };
  } catch {
    return { enabled: true, model: env.ollama.model, reachable: false, modelAvailable: false };
  }
}

async function chat({ message, history = [], userId }) {
  const matches = await matchProducts(userId, message);
  // Prefer in-stock items; only fall back to out-of-stock when nothing else matches.
  const inStock = matches.filter(({ product: p }) => p.stock > 0);
  const pool = inStock.length ? inStock : matches;
  // Only surface products with a meaningful match. If nothing clears the bar,
  // show an empty catalog so the model honestly says nothing fits instead of
  // pushing irrelevant products.
  const strong = pool.filter(({ score }) => score >= 5);
  const shown = strong.slice(0, 4);

  const userMsg = `${message}\n\n--- PRODUCT CATALOG (matches for this request, best first) ---\n${catalogBlock(shown)}\n--- END CATALOG ---`;

  const prior = history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));

  let reply;
  let llm = false;
  if (env.ollama.enabled) {
    try {
      reply = await ollamaChat([{ role: 'system', content: SYSTEM_PROMPT }, ...prior, { role: 'user', content: userMsg }]);
      llm = true;
    } catch {
      llm = false;
    }
  }
  if (!reply) {
    const names = shown.map(({ product: p }) => `**${p.title}**`).join(', ');
    reply = names
      ? `Here are my top picks for you: ${names}. Tell me your skin type or main concern and I can narrow it down.`
      : 'I could not find matching products in the catalog yet. Tell me your skin type and what you are looking for — cleanser, serum, sunscreen — and I will check again.';
  }

  return {
    reply,
    llm,
    model: env.ollama.model,
    products: shown.map(({ product: p }) => serializeProduct(p)),
  };
}

module.exports = { chat, advisorStatus, matchProducts };
