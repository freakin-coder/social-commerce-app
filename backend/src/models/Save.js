const mongoose = require('mongoose');

const saveSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
  },
  { timestamps: true }
);

saveSchema.index({ user: 1, post: 1 }, { unique: true });
saveSchema.index({ user: 1, _id: -1 });

module.exports = mongoose.model('Save', saveSchema);
