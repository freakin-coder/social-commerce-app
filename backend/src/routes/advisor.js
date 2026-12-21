const express = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../utils/validate');
const advisor = require('../services/advisor');

const router = express.Router();

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(1000),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) }))
    .max(10)
    .default([]),
});

router.get('/status', requireAuth, async (_req, res) => {
  res.json({ advisor: await advisor.advisorStatus() });
});

router.post('/chat', requireAuth, validate(chatSchema), async (req, res) => {
  const result = await advisor.chat({ ...req.body, userId: req.user._id });
  res.json(result);
});

module.exports = router;
