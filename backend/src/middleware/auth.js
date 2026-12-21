const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { HttpError } = require('../utils/httpError');

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

async function loadUser(req, required) {
  const token = extractToken(req);
  if (!token) {
    if (required) throw new HttpError(401, 'Authentication required');
    return;
  }
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, 'User no longer exists');
  req.user = user;
}

const requireAuth = (req, _res, next) => loadUser(req, true).then(() => next(), next);
const optionalAuth = (req, _res, next) => loadUser(req, false).then(() => next(), next);

module.exports = { signToken, verifyToken, requireAuth, optionalAuth };
