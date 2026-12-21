const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema(
  { url: { type: String, required: true }, publicId: { type: String } },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    text: { type: String, maxlength: 2000, default: '' },
    images: { type: [imageSchema], default: [] },
    // Free-form niche tag (cosmetics, fitness, food...) and hashtags parsed from text
    category: { type: String, maxlength: 40, default: '' },
    tags: { type: [String], default: [], index: true },
    // Commerce hook: products recommended/sold in this post
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    likesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    savesCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

postSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);
