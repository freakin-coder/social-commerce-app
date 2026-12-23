const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    // Exactly two participants for one-to-one chat, stored sorted so the pair is unique
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    participantsKey: { type: String, required: true, unique: true },
    lastMessage: {
      text: String,
      sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      createdAt: Date,
    },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    // Per-user unread counters: { "<userId>": n }
    unread: { type: Map, of: Number, default: {} },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

conversationSchema.statics.keyFor = (a, b) => [String(a), String(b)].sort().join(':');

module.exports = mongoose.model('Conversation', conversationSchema);
