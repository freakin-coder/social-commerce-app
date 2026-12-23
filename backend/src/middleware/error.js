const env = require('../config/env');

function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors)[0]?.message || message;
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `${field} already in use`;
  } else if (err.name === 'MulterError') {
    status = 400;
  }

  if (status >= 500 && !env.isTest) console.error(err);
  res.status(status).json({ error: status >= 500 && env.isProd ? 'Internal server error' : message, details: err.details });
}

module.exports = { notFound, errorHandler };
