require('dotenv').config({ quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/social_commerce',
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  // Express "trust proxy" setting: number of proxy hops in front of the API (0 = clients connect directly)
  trustProxy: Number(process.env.TRUST_PROXY || 0),
  corsOrigins: (process.env.CORS_ORIGINS || '*').split(',').map((s) => s.trim()),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
    folder: process.env.CLOUDINARY_FOLDER || 'social-commerce',
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || 'Social Commerce <no-reply@example.com>',
  },
  // Local SLM (Ollama) powering the AI beauty/product advisor
  ollama: {
    url: (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, ''),
    model: process.env.OLLAMA_MODEL || 'qwen2.5:3b',
    enabled: process.env.ADVISOR_ENABLED !== 'false',
    domain: process.env.ADVISOR_DOMAIN || 'beauty',
  },
  embeddingModel: process.env.EMBEDDING_MODEL || 'nomic-embed-text',
};

env.isProd = env.nodeEnv === 'production';
env.isTest = env.nodeEnv === 'test';
env.useCloudinary = Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);

const PLACEHOLDER_SECRETS = ['dev-insecure-secret-change-me', 'change-me-to-a-long-random-string'];
if (env.isProd && (PLACEHOLDER_SECRETS.includes(env.jwtSecret) || env.jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be set to a random string of at least 32 characters in production');
}

module.exports = env;
