const { HttpError } = require('./httpError');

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

module.exports = { validate };
