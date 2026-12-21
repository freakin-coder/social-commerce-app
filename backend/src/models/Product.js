const mongoose = require('mongoose');

// Commerce layer: product listings that make up a creator's/seller's shop.
const productSchema = new mongoose.Schema(
  {
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, maxlength: 4000, default: '' },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true, maxlength: 3 },
    images: [{ url: { type: String, required: true }, publicId: String, _id: false }],
    category: { type: String, maxlength: 40, default: '' },
    // Beauty/advisor attributes used for personalised recommendations
    skinTypes: [{ type: String, lowercase: true, trim: true, maxlength: 30 }],
    ingredients: [{ type: String, lowercase: true, trim: true, maxlength: 60 }],
    // Dense embedding for semantic retrieval (generated via Ollama, lazy-loaded
    // into an in-memory vector index — see services/vectorIndex.js)
    embedding: { type: [Number], default: undefined },
    // External/affiliate purchase link; checkout & orders are a future extension
    affiliateUrl: { type: String, maxlength: 500, default: '' },
    stock: { type: Number, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Product', productSchema);
