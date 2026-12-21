const base = 'http://127.0.0.1:4000/api';
(async () => {
  const login = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'demo', password: 'password123' }),
  }).then((r) => r.json());
  const csv = [
    'title,description,price,currency,category,stock',
    'Calming Centella Mist,Soothing facial mist with centella asiatica for redness,18,USD,skincare,60',
    'Beard Conditioning Oil,Argan and jojoba oil for beard softness,22,USD,grooming,40',
  ].join('\n');
  const res = await fetch(`${base}/products/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.token}` },
    body: JSON.stringify({ csv, autoTag: true }),
  });
  const j = await res.json();
  console.log('status', res.status, 'imported:', j.imported, 'tagged:', j.tagged, 'errors:', JSON.stringify(j.errors));
  (j.products || []).forEach((p) => console.log('-', p.title, '|', JSON.stringify(p.skinTypes), '|', JSON.stringify(p.ingredients)));
})();
