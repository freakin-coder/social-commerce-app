const mongoose = require('mongoose');

// Cursor pagination on _id (descending). Returns { filter, limit } to apply and a helper to build the page.
function parseCursor(query, { defaultLimit = 10, maxLimit = 50 } = {}) {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  const cursor = query.cursor && mongoose.isValidObjectId(query.cursor) ? query.cursor : null;
  return { limit, cursorFilter: cursor ? { _id: { $lt: new mongoose.Types.ObjectId(cursor) } } : {} };
}

function buildPage(items, limit) {
  const hasMore = items.length > limit;
  const page = hasMore ? items.slice(0, limit) : items;
  return { items: page, nextCursor: hasMore ? String(page[page.length - 1]._id) : null };
}

module.exports = { parseCursor, buildPage };
