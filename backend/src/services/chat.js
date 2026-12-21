const mongoose = require('mongoose');
const { Conversation, Message, User } = require('../models');
const { HttpError } = require('../utils/httpError');
const { emitToUser } = require('./realtime');
const { serializeMessage, serializeConversation } = require('./serializers');
const { notify } = require('./notify');

const PARTICIPANT_FIELDS = 'username displayName avatarUrl';

async function getOrCreateConversation(userId, otherUserId) {
  if (!mongoose.isValidObjectId(otherUserId)) throw new HttpError(400, 'Invalid user id');
  if (String(userId) === String(otherUserId)) throw new HttpError(400, "You can't message yourself");
  if (!(await User.exists({ _id: otherUserId }))) throw new HttpError(404, 'User not found');
  const participantsKey = Conversation.keyFor(userId, otherUserId);
  const conv = await Conversation.findOneAndUpdate(
    { participantsKey },
    { $setOnInsert: { participants: [userId, otherUserId], participantsKey, lastMessageAt: new Date() } },
    { upsert: true, new: true }
  );
  return conv.populate('participants', PARTICIPANT_FIELDS);
}

async function loadConversationFor(conversationId, userId) {
  if (!mongoose.isValidObjectId(conversationId)) throw new HttpError(404, 'Conversation not found');
  const conv = await Conversation.findById(conversationId);
  if (!conv || !conv.participants.some((p) => p.equals(userId))) throw new HttpError(404, 'Conversation not found');
  return conv;
}

// Persist a message, update the conversation, and push it to both participants in real time.
async function sendMessage({ conversationId, sender, text = '', imageUrl = '' }) {
  text = String(text || '').trim();
  if (!text && !imageUrl) throw new HttpError(400, 'Message cannot be empty');
  if (text.length > 4000) throw new HttpError(400, 'Message too long');
  const conv = await loadConversationFor(conversationId, sender._id);
  const message = await Message.create({ conversation: conv._id, sender: sender._id, text, imageUrl });
  const recipient = conv.participants.find((p) => !p.equals(sender._id));

  const updated = await Conversation.findByIdAndUpdate(
    conv._id,
    {
      $set: { lastMessage: { text: text || '📷 Photo', sender: sender._id, createdAt: message.createdAt }, lastMessageAt: message.createdAt },
      $inc: { [`unread.${recipient}`]: 1 },
    },
    { new: true }
  ).populate('participants', PARTICIPANT_FIELDS);

  const payload = serializeMessage(message);
  for (const p of updated.participants) {
    emitToUser(p._id, 'message:new', { message: payload, conversation: serializeConversation(updated, p._id) });
  }
  await notify({ recipient, actor: sender, type: 'message', conversation: conv._id, text: text || 'Sent a photo' });
  return payload;
}

async function markRead(conversationId, userId) {
  const conv = await loadConversationFor(conversationId, userId);
  const now = new Date();
  await Message.updateMany({ conversation: conv._id, sender: { $ne: userId }, readAt: null }, { $set: { readAt: now } });
  await Conversation.updateOne({ _id: conv._id }, { $set: { [`unread.${userId}`]: 0 } });
  const other = conv.participants.find((p) => !p.equals(userId));
  emitToUser(other, 'message:read', { conversationId: String(conv._id), readerId: String(userId), readAt: now });
  return { ok: true, readAt: now };
}

module.exports = { getOrCreateConversation, loadConversationFor, sendMessage, markRead, PARTICIPANT_FIELDS };
