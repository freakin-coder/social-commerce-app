// Domain packs make the advisor sellable across verticals: each pack defines
// the vocabulary, attribute fields, matching weights and consultant persona
// for one domain. Select with ADVISOR_DOMAIN (default: beauty).
//
// A new vertical = a new entry here + matching Product attributes + catalog
// data. No changes to retrieval or chat plumbing required.

const BEAUTY_TERMS = [
  'oily', 'dry', 'combination', 'sensitive', 'normal', 'acne', 'blemish', 'pimple',
  'pigmentation', 'dark spots', 'wrinkles', 'fine lines', 'aging', 'anti aging', 'anti-aging',
  'dull', 'glow', 'hydration', 'hydrating', 'moisture', 'spf', 'sunscreen', 'sunblock',
  'vitamin c', 'niacinamide', 'salicylic', 'glycolic', 'retinol', 'hyaluronic', 'ceramide',
  'fragrance free', 'vegan', 'cruelty free', 'organic', 'matte', 'dewy',
];

const packs = {
  beauty: {
    name: 'beauty',
    // Extra domain vocabulary matched against the raw user message.
    terms: BEAUTY_TERMS,
    // Product fields that carry structured attributes (in addition to
    // title/description/category which are always searched).
    attributeFields: ['skinTypes', 'ingredients'],
    // Query-side synonyms: when the user says one term, products tagged with a
    // related term still count as matches (e.g. "wrinkles" ↔ "fine lines").
    synonyms: {
      wrinkles: ['fine lines', 'aging', 'anti-aging', 'firmness', 'texture', 'plump'],
      'fine lines': ['wrinkles', 'aging', 'firmness', 'texture', 'plump'],
      acne: ['blemish', 'pimple', 'breakout'],
      'dark spots': ['pigmentation', 'spots'],
      dull: ['glow', 'radiance', 'brightening'],
      hydration: ['moisture', 'hyaluronic'],
      'oil control': ['mattifying', 'sebum'],
      sensitive: ['gentle', 'soothing', 'fragrance free'],
    },
    weights: { title: 4, category: 3, attribute: 4, description: 1, termAttribute: 5, termAnywhere: 2, follow: 2, outOfStock: -2, vector: 8 },
    matchThreshold: 5,
    // Cosine similarity at which a product qualifies with zero keyword evidence.
    semanticThreshold: 0.7,
    maxProducts: 4,
    systemPrompt: `You are a friendly beauty and shopping advisor inside a social commerce app. You help customers find the right products.

Rules:
- Recommend ONLY products from the catalog provided in each message, by their exact titles. Never invent products, prices, or claims.
- Match products to the customer's stated skin type, concerns, and preferences. If they haven't shared skin type or concerns yet, ask ONE short clarifying question, but still suggest your best catalog matches.
- Keep replies short (under ~120 words), warm and confident, like a real beauty consultant. Mention product names and briefly why they fit (ingredient or skin-type reason).
- If nothing in the catalog fits, say so honestly and suggest what info would help.
- Do not give medical advice; for conditions like severe acne or rashes, suggest a dermatologist.`,
  },
};

function getPack(name) {
  const pack = packs[name] || packs.beauty;
  if (!packs[name]) console.warn(`[advisor] unknown ADVISOR_DOMAIN "${name}", falling back to "beauty"`);
  return pack;
}

module.exports = { packs, getPack };
