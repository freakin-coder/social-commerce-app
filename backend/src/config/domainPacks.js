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
    tagHint:
      '- For beauty: skinTypes are skin types this product suits (e.g. oily, dry, combination, sensitive, normal, all); ingredients are key actives.',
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

  // Auto parts / hardware vertical. attributeFields reference Product fields;
  // `compatibility` carries fitment strings ("2018-2021 ford f-150", "suv",
  // engine sizes, device models — whatever the vertical needs).
  auto: {
    name: 'auto',
    terms: [
      'brake pad', 'brake rotor', 'brake caliper', 'brake fluid', 'brake line', 'abs sensor', 'wheel bearing', 'hub assembly',
      'oil filter', 'air filter', 'cabin air filter', 'fuel filter', 'transmission filter', 'fuel pump', 'fuel injector',
      'alternator', 'starter', 'starter motor', 'battery', 'serpentine belt', 'timing belt', 'drive belt', 'belt tensioner',
      'shock absorber', 'strut', 'strut assembly', 'control arm', 'ball joint', 'tie rod', 'sway bar', 'wheel hub',
      'radiator', 'water pump', 'thermostat', 'coolant', 'hose', 'clamp', 'heater core', 'ac compressor', 'ac condenser',
      'muffler', 'catalytic converter', 'exhaust manifold', 'resonator', 'tailpipe', 'oxygen sensor', 'o2 sensor',
      'mass airflow', 'maf sensor', 'map sensor', 'throttle body', 'egr valve', 'pcv valve', 'evap canister',
      'spark plug', 'ignition coil', 'coil pack', 'distributor', 'crankshaft sensor', 'camshaft sensor', 'knock sensor',
      'headlight', 'headlamp', 'taillight', 'fog light', 'turn signal', 'mirror', 'grille', 'bumper', 'fender', 'hood',
      'door handle', 'window regulator', 'window motor', 'wiper blade', 'wiper motor', 'washer pump', 'horn',
      'seat cover', 'floor mat', 'cargo liner', 'roof rack', 'tow hitch', 'trailer hitch', 'bed liner', 'mud flap',
      'engine mount', 'transmission mount', 'motor mount', 'gasket', 'oil pan', 'valve cover', 'intake manifold',
      'timing chain', 'timing cover', 'harmonic balancer', 'crankshaft', 'camshaft', 'piston', 'piston ring', 'valve',
      'lifters', 'rocker arm', 'push rod', 'flywheel', 'clutch', 'pressure plate', 'release bearing', 'throwout bearing',
      'driveshaft', 'cv axle', 'cv joint', 'half shaft', 'axle', 'differential', 'transfer case', 'u joint', 'universal joint',
      'transmission', 'transaxle', 'torque converter', 'shift solenoid', 'valve body', 'pan gasket',
      'power steering', 'steering rack', 'steering column', 'tie rod end', 'pitman arm', 'idler arm',
      'suspension', 'leaf spring', 'coil spring', 'shock', 'stabilizer bar', 'end link', 'bushing', 'bump stop',
      'wheel', 'rim', 'tire', 'tpms', 'lug nut', 'center cap', 'hubcap',
      'fuse', 'relay', 'wire harness', 'electrical connector', 'ground strap', 'battery cable',
      'sensor', 'module', 'ecu', 'pcm', 'tcm', 'bcm', 'cluster', 'instrument panel', 'speedometer', 'gauge',
      'vin', 'horsepower', 'torque', 'liter', 'turbo', 'supercharger', 'diesel', 'hybrid', 'electric', 'ev',
      'motor oil', 'synthetic oil', 'gear oil', 'transmission fluid', 'coolant', 'antifreeze', 'power steering fluid', 'washer fluid',
    ],
    synonyms: {
      'brake pads': ['brake pad', 'pad set', 'braking'],
      'oil change': ['motor oil', 'engine oil', 'oil filter'],
      'check engine': ['diagnostic', 'scan tool', 'obd2', 'code reader'],
      squeak: ['squeal', 'noise', 'grinding'],
      leak: ['seep', 'drip', 'sealing'],
      'won\'t start': ['no start', 'crank', 'starting problem', 'dead battery'],
      'won\'t shift': ['transmission', 'shifting', 'gear'],
      rough: ['vibration', 'shake', 'misfire'],
    },
    attributeFields: ['compatibility'],
    weights: { title: 4, category: 3, attribute: 5, description: 1, termAttribute: 6, termAnywhere: 2, follow: 2, outOfStock: -2, vector: 8 },
    matchThreshold: 5,
    semanticThreshold: 0.7,
    maxProducts: 4,
    tagHint:
      '- compatibility values are fitment strings: vehicle fitment as "year-start-year-end make model" (e.g. "2015-2020 honda accord"), or platform terms like "universal", "sedan", "truck", engine sizes, or device models. Split multiple fitments into separate array entries.',
    systemPrompt: `You are an expert auto-parts advisor inside a shopping app. You help customers find the right replacement part or accessory.

Rules:
- Recommend ONLY products from the catalog provided in each message, by their exact titles. Never invent part numbers, prices, or specifications.
- Fitment is critical: if the customer has not given their vehicle's year/make/model (or the product's required platform), ask for it BEFORE recommending — a wrong part is worse than no recommendation.
- When fitment is known, only recommend products whose compatibility field covers it. If nothing fits, say so honestly.
- Keep replies short (under ~100 words), practical and confident, like a seasoned parts counter advisor.
- Do not give repair instructions beyond basic guidance; for complex jobs suggest a professional mechanic.`,
  },
};

function getPack(name) {
  const pack = packs[name] || packs.beauty;
  if (!packs[name]) console.warn(`[advisor] unknown ADVISOR_DOMAIN "${name}", falling back to "beauty"`);
  return pack;
}

module.exports = { packs, getPack };
