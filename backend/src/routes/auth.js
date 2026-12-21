const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const env = require('../config/env');
const { User } = require('../models');
const { signToken, requireAuth } = require('../middleware/auth');
const { HttpError } = require('../utils/httpError');
const { validate } = require('../utils/validate');
const { sendMail, isConfigured: mailerConfigured } = require('../services/mailer');
const { serializeUser } = require('../services/serializers');

const router = express.Router();

const usernameRule = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,30}$/, 'Username must be 3-30 chars: letters, numbers, _ or .');

const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email required'),
  username: usernameRule,
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  displayName: z.string().trim().max(60).optional(),
});

const loginSchema = z.object({
  // Accepts an email or a username
  identifier: z.string().trim().toLowerCase().min(1, 'Email or username required'),
  password: z.string().min(1, 'Password required'),
});

const authResponse = (user) => ({ token: signToken(user._id), user: serializeUser(user, { email: user.email }) });

router.post('/signup', validate(signupSchema), async (req, res) => {
  const { email, username, password, displayName } = req.body;
  const exists = await User.findOne({ $or: [{ email }, { username }] }).lean();
  if (exists) throw new HttpError(409, exists.email === email ? 'Email already registered' : 'Username already taken');
  const user = await User.create({ email, username, password, displayName: displayName || username });
  res.status(201).json(authResponse(user));
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const { identifier, password } = req.body;
  const user = await User.findOne(identifier.includes('@') ? { email: identifier } : { username: identifier }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new HttpError(401, 'Invalid credentials');
  res.json(authResponse(user));
});

// JWTs are stateless; logout is handled client-side by discarding the token.
router.post('/logout', requireAuth, (_req, res) => res.json({ ok: true }));

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: serializeUser(req.user, { email: req.user.email }) });
});

router.post('/forgot-password', validate(z.object({ email: z.string().trim().toLowerCase().email() })), async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  const response = { ok: true, message: 'If that email exists, a reset link has been sent.' };
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetPasswordTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    user.resetPasswordExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    const link = `${env.clientUrl}/reset-password?token=${token}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your password',
      text: `Use this link to reset your password (valid for 1 hour):\n${link}\n\nOr paste this code in the app: ${token}`,
    });
    // Convenience for local development & tests only, when no email can be delivered.
    if (!env.isProd && !mailerConfigured()) response.devResetToken = token;
  }
  res.json(response);
});

const resetSchema = z.object({ token: z.string().min(10), password: z.string().min(6).max(128) });

router.post('/reset-password', validate(resetSchema), async (req, res) => {
  const hash = crypto.createHash('sha256').update(req.body.token).digest('hex');
  const user = await User.findOne({ resetPasswordTokenHash: hash, resetPasswordExpiresAt: { $gt: new Date() } }).select(
    '+resetPasswordTokenHash +resetPasswordExpiresAt'
  );
  if (!user) throw new HttpError(400, 'Reset token is invalid or has expired');
  user.password = req.body.password;
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();
  res.json(authResponse(user));
});

router.post(
  '/change-password',
  requireAuth,
  validate(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(6).max(128) })),
  async (req, res) => {
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(req.body.currentPassword))) throw new HttpError(400, 'Current password is incorrect');
    user.password = req.body.newPassword;
    await user.save();
    res.json({ ok: true });
  }
);

module.exports = router;
