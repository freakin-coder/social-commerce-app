const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../utils/validate');
const { HttpError } = require('../utils/httpError');
const { AdvisorThread } = require('../models');
const advisor = require('../services/advisor');

const router = express.Router();

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(1000),
  threadId: z.string().optional(),
});

router.get('/status', requireAuth, async (_req, res) => {
  res.json({ advisor: await advisor.advisorStatus() });
});

router.get('/threads', requireAuth, async (req, res) => {
  const threads = await AdvisorThread.find({ user: req.user._id })
    .sort({ lastMessageAt: -1 })
    .limit(20)
    .select('title lastMessageAt messages')
    .lean();
  res.json({
    threads: threads.map((t) => ({
      id: String(t._id),
      title: t.title,
      lastMessageAt: t.lastMessageAt,
      messageCount: t.messages.length,
    })),
  });
});

router.get('/threads/:id', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Thread not found');
  const thread = await AdvisorThread.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!thread) throw new HttpError(404, 'Thread not found');
  res.json({ thread });
});

router.delete('/threads/:id', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Thread not found');
  const result = await AdvisorThread.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!result.deletedCount) throw new HttpError(404, 'Thread not found');
  res.json({ ok: true });
});

// Lightweight analytics for the client dashboard: conversation volume, top
// customer queries and most-recommended products. This is the retention
// feature — it shows catalog gaps (asked-for items you don't stock).
router.get('/analytics', requireAuth, async (_req, res) => {
  const [threads, messageCount, topQueries, topProducts] = await Promise.all([
    AdvisorThread.countDocuments(),
    AdvisorThread.aggregate([{ $unwind: '$messages' }, { $count: 'n' }]),
    AdvisorThread.aggregate([
      { $unwind: '$messages' },
      { $match: { 'messages.role': 'user' } },
      { $group: { _id: '$messages.content', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    AdvisorThread.aggregate([
      { $unwind: '$messages' },
      { $unwind: '$messages.products' },
      { $group: { _id: '$messages.products.title', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);
  res.json({
    domain: advisor.pack?.name,
    threads,
    messages: messageCount[0]?.n || 0,
    topQueries: topQueries.map((q) => ({ query: q._id, count: q.count })),
    topProducts: topProducts.map((p) => ({ title: p._id, count: p.count })),
  });
});

router.post('/chat', requireAuth, validate(chatSchema), async (req, res) => {
  // History comes from the persisted thread when threadId is given, so the
  // server is the source of truth; client-sent history is only a fallback.
  let history = [];
  let thread = null;
  if (req.body.threadId && mongoose.isValidObjectId(req.body.threadId)) {
    thread = await AdvisorThread.findOne({ _id: req.body.threadId, user: req.user._id }).lean();
    if (thread) history = thread.messages.slice(-10);
  }
  if (!history.length) history = [];

  const result = await advisor.chat({ message: req.body.message, history, userId: req.user._id });

  const saved = await AdvisorThread.appendExchange({
    userId: req.user._id,
    threadId: thread ? String(thread._id) : undefined,
    userText: req.body.message,
    reply: result.reply,
    products: result.products,
  });

  res.json({ ...result, threadId: String(saved._id) });
});

module.exports = router;
