const { z } = require('zod');
const { HttpError } = require('./httpError');

// Path segments under /api/users that must not be shadowed by a profile
const RESERVED_USERNAMES = ['online', 'me'];

const usernameRule = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,30}$/, 'Username must be 3-30 chars: letters, numbers, _ or .')
  .refine((u) => !RESERVED_USERNAMES.includes(u), 'That username is reserved');

// Validate req[source] against a zod schema and replace it with the parsed value.
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(new HttpError(400, details[0]?.message || 'Invalid input', details));
  }
  if (source === 'body') {
    req.rawBody = req.body;
    req.body = result.data;
  } else {
    req.valid = { ...(req.valid || {}), [source]: result.data };
  }
  next();
};

module.exports = { validate, usernameRule };
