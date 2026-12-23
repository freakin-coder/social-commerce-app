const express = require('express');
const mongoose = require('mongoose');
const { Notification } = require('../models');
const { requireAuth } = require('../middleware/auth');
const { parseCursor, buildPage } = require('../utils/pagination');
const { serializeNotification } = require('../services/serializers');
const { HttpError } = require('../utils/httpError');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const { limit, cursorFilter } = parseCursor(req.query, { defaultLimit: 20 });
  const rows = await Notification.find({ recipient: req.user._id, ...cursorFilter })
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate('actor', 'username displayName avatarUrl');
  const page = buildPage(rows, limit);
  res.json({ items: page.items.map(serializeNotification), nextCursor: page.nextCursor });
});

router.get('/unread-count', async (req, res) => {
  res.json({ count: await Notification.countDocuments({ recipient: req.user._id, read: false, type: { $ne: 'message' } }) });
});

router.post('/read-all', async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, read: false }, { $set: { read: true } });
  res.json({ ok: true });
});

router.post('/:id/read', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Notification not found');
  const r = await Notification.updateOne({ _id: req.params.id, recipient: req.user._id }, { $set: { read: true } });
  if (!r.matchedCount) throw new HttpError(404, 'Notification not found');
  res.json({ ok: true });
});

module.exports = router;
