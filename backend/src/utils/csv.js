// Minimal CSV parser: handles quoted fields, escaped quotes, CRLF.
// Returns array of objects keyed by the header row.
function parseCsv(text) {
  const rows = [];
  let field = '';
  let row = [];
  let inQuotes = false;
  const src = String(text).replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  return rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])));
}

// Accepts common header aliases so client exports mostly work as-is.
const ALIASES = {
  name: 'title',
  product_name: 'title',
  item: 'title',
  price_usd: 'price',
  mrp: 'price',
  link: 'affiliateurl',
  url: 'affiliateurl',
  buy_link: 'affiliateurl',
  image: 'imageurl',
  image_url: 'imageurl',
  photo: 'imageurl',
  stock_qty: 'stock',
  quantity: 'stock',
};

function normalizeRow(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const lk = k.toLowerCase();
    const key = ALIASES[lk] || lk;
    if (v !== '' && v !== undefined && v !== null) out[key] = v;
  }
  return out;
}

module.exports = { parseCsv, normalizeRow };
