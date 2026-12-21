const env = require('../config/env');

// Thin client for Ollama's embedding endpoint. nomic-embed-text produces 768-dim
// vectors and runs fine on CPU.

async function embed(text) {
  const res = await fetch(`${env.ollama.url}/api/embed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: env.embeddingModel, input: text.slice(0, 4000) }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`Ollama embed HTTP ${res.status}`);
  const data = await res.json();
  const vec = data.embeddings?.[0];
  if (!vec) throw new Error('Ollama embed returned no vector');
  return vec;
}

// The text a product is embedded as: everything a customer might describe it by.
function productText(p) {
  return [
    p.title,
    p.description,
    p.category,
    ...(p.skinTypes || []),
    ...(p.ingredients || []),
  ]
    .filter(Boolean)
    .join('. ');
}

module.exports = { embed, productText };
