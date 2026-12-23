// Generates embeddings for every active product missing one.
// Usage: node scripts/backfill-embeddings.js
const mongoose = require('mongoose');
const env = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const { Product } = require('../src/models');
const { embed, productText } = require('../src/services/embeddings');

async function main() {
  await connectDB();
  const products = await Product.find({ isActive: true, $or: [{ embedding: { $exists: false } }, { embedding: { $size: 0 } }] });
  console.log(`Embedding ${products.length} products with ${env.embeddingModel}…`);
  let done = 0;
  for (const p of products) {
    try {
      const vec = await embed(productText(p));
      await Product.updateOne({ _id: p._id }, { $set: { embedding: vec } });
      done++;
      if (done % 10 === 0) console.log(`${done}/${products.length}`);
    } catch (err) {
      console.error(`failed for ${p._id}: ${err.message}`);
    }
  }
  console.log(`Done: ${done}/${products.length} embedded.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
