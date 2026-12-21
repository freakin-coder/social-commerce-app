const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');
const env = require('./config/env');
const { UPLOAD_DIR } = require('./services/storage');
const { notFound, errorHandler } = require('./middleware/error');

function createApp() {
  const app = express();
  app.set('trust proxy', env.trustProxy);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.corsOrigins.includes('*') ? true : env.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  if (!env.isTest) app.use(morgan('dev'));

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.isProd ? 50 : 1000, standardHeaders: 'draft-7', legacyHeaders: false });

  app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString(), storage: env.useCloudinary ? 'cloudinary' : 'local' }));
  app.use('/api/auth', authLimiter, require('./routes/auth'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/posts', require('./routes/posts'));
  app.use('/api/chat', require('./routes/chat'));
  app.use('/api/notifications', require('./routes/notifications'));
  app.use('/api/products', require('./routes/products'));
  app.use('/api/advisor', require('./routes/advisor'));
  app.use('/api/uploads', require('./routes/uploads'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
