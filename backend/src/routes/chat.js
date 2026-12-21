const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { Conversation, Message } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../utils/validate');
const { parseCursor, buildPage } = require('../utils/pagination');
const { serializeConversation, serializeMessage } = require('../services/serializers');
const chat = require('../services/chat');

const router = express.Router();
router.use(requireAuth);

router.get('/conversations', async (req, res) => {
  const convs = await Conversation.find({ participants: req.user._id, lastMessage: { $exists: true } })
    .sort({ lastMessageAt: -1 })
    .limit(100)
    .populate('participants', chat.PARTICIPANT_FIELDS);
  res.json({ items: convs.map((c) => serializeConversation(c, req.user._id)) });
});

router.post('/conversations', validate(z.object({ userId: z.string() })), async (req, res) => {
  const conv = await chat.getOrCreateConversation(req.user._id, req.body.userId);
  res.json({ conversation: serializeConversation(conv, req.user._id) });
});

router.get('/conversations/:id', async (req, res) => {
  const conv = await chat.loadConversationFor(req.params.id, req.user._id);
  await conv.populate('participants', chat.PARTICIPANT_FIELDS);
  res.json({ conversation: serializeConversation(conv, req.user._id) });
});

// Newest-first page of messages; clients reverse for display.
router.get('/conversations/:id/messages', async (req, res) => {
  const conv = await chat.loadConversationFor(req.params.id, req.user._id);
  const { limit, cursorFilter } = parseCursor(req.query, { defaultLimit: 30, maxLimit: 100 });
  const messages = await Message.find({ conversation: conv._id, ...cursorFilter }).sort({ _id: -1 }).limit(limit + 1);
  const page = buildPage(messages, limit);
  res.json({ items: page.items.map(serializeMessage), nextCursor: page.nextCursor });
});

router.post(
  '/conversations/:id/messages',
  validate(z.object({ text: z.string().max(4000).optional(), imageUrl: z.string().max(500).optional() })),
  async (req, res) => {
    const message = await chat.sendMessage({ conversationId: req.params.id, sender: req.user, ...req.body });
    res.status(201).json({ message });
  }
);

router.post('/conversations/:id/read', async (req, res) => {
  res.json(await chat.markRead(req.params.id, req.user._id));
});

router.get('/unread-count', async (req, res) => {
  const [row] = await Conversation.aggregate([
    { $match: { participants: new mongoose.Types.ObjectId(String(req.user._id)) } },
    { $group: { _id: null, total: { $sum: { $ifNull: [`$unread.${req.user._id}`, 0] } } } },
  ]);
  res.json({ count: row?.total || 0 });
});

module.exports = router;
