const env = require('../config/env');
const { getPack } = require('../config/domainPacks');

// Auto-tagging: asks the local SLM to propose the domain pack's attribute
// fields (skinTypes, ingredients, …) for a product during catalog import.
// Suggestions are merged with any client-supplied values; failures fall back
// to keyword overlap so import never blocks on the model.

const MAX_FIELD_VALUES = { skinTypes: 10, ingredients: 30 };

async function suggestAttributes(product, pack = getPack(env.ollama.domain)) {
  const fields = pack.attributeFields;
  if (!fields.length || !env.ollama.enabled) return {};

  const prompt = `You are tagging a product catalog for a "${pack.name}" shopping advisor.
For the product below, propose values for these fields: ${fields.join(', ')}.
- Use lowercase terms. Pick the most specific 1-6 values per field; use an empty array if unsure.
- For beauty: skinTypes are skin types this product suits (e.g. oily, dry, combination, sensitive, normal, all); ingredients are key actives.
- Return ONLY a JSON object like {"${fields[0]}": ["..."], "${fields[1]}": ["..."]}. No prose.`;

  try {
    const res = await fetch(`${env.ollama.url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.ollama.model,
        messages: [
          { role: 'system', content: prompt },
          {
            role: 'user',
            content: `Title: ${product.title}\nCategory: ${product.category || 'unknown'}\nDescription: ${(product.description || '').slice(0, 600)}`,
          },
        ],
        stream: false,
        format: 'json',
        options: { temperature: 0.1, num_predict: 200 },
      }),
      signal: AbortSignal.timeout(90000),
    });
    if (!res.ok) return {};
    const data = await res.json();
    const parsed = JSON.parse(data.message?.content || '{}');
    const out = {};
    for (const f of fields) {
      const vals = Array.isArray(parsed[f]) ? parsed[f] : [];
      const clean = [...new Set(vals.map((v) => String(v).toLowerCase().trim()).filter(Boolean))].slice(
        0,
        MAX_FIELD_VALUES[f] || 10
      );
      if (clean.length) out[f] = clean;
    }
    return out;
  } catch {
    return {};
  }
}

module.exports = { suggestAttributes };
