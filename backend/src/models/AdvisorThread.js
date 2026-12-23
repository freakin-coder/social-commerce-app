const mongoose = require('mongoose');

// Persisted AI-advisor conversations: powers chat history restore and gives
// per-client analytics (top queries, catalog gaps) for free later.
const advisorThreadSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, maxlength: 120, default: '' },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true, maxlength: 8000 },
        // Serialized product snapshots shown with the reply (display only)
        products: { type: [mongoose.Schema.Types.Mixed], default: undefined },
        createdAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

advisorThreadSchema.index({ user: 1, lastMessageAt: -1 });

const MAX_MESSAGES = 100;

advisorThreadSchema.statics.appendExchange = async function ({ userId, threadId, userText, reply, products }) {
  let thread;
  if (threadId && mongoose.isValidObjectId(threadId)) {
    thread = await this.findOne({ _id: threadId, user: userId });
  }
  if (!thread) {
    thread = await this.create({
      user: userId,
      title: userText.slice(0, 120),
      messages: [],
    });
  }
  thread.messages.push({ role: 'user', content: userText });
  thread.messages.push({ role: 'assistant', content: reply, products });
  if (thread.messages.length > MAX_MESSAGES) thread.messages = thread.messages.slice(-MAX_MESSAGES);
  thread.lastMessageAt = new Date();
  await thread.save();
  return thread;
};

module.exports = mongoose.model('AdvisorThread', advisorThreadSchema);
