process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { User, Product } = require('../src/models');
const advisor = require('../src/services/advisor');

// Eval harness: verifies retrieval quality (the deterministic half of the
// advisor) against a fixed catalog. The LLM phrasing layer is not tested here —
// it only explains whatever retrieval returns.

let mongo;
let user;

const catalog = [
  { title: 'Oil-Control Gel Moisturizer', price: 32, category: 'skincare', stock: 80, skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['niacinamide', 'zinc pca', 'salicylic acid'], description: 'Lightweight gel-cream that controls shine without drying.' },
  { title: 'BHA Exfoliating Toner', price: 28, category: 'skincare', stock: 65, skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['salicylic acid', 'witch hazel'], description: 'Daily leave-on exfoliant that unclogs pores.' },
  { title: 'Mineral Matte Foundation', price: 27, category: 'cosmetics', stock: 95, skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['zinc oxide'], description: 'Oil-free foundation with buildable coverage.' },
  { title: 'Dewy Skin Primer', price: 26, category: 'cosmetics', stock: 60, skinTypes: ['all', 'dry', 'normal'], ingredients: ['hyaluronic acid', 'glycerin'], description: 'Hydrating primer for a glass-skin finish.' },
  { title: 'Gentle Vitamin C Serum', price: 38, category: 'skincare', stock: 45, skinTypes: ['all', 'dry', 'combination'], ingredients: ['vitamin c', 'ferulic acid'], description: 'Brightening serum for dullness and dark spots.' },
  { title: 'SPF 50 Invisible Sunscreen', price: 24, category: 'skincare', stock: 150, skinTypes: ['oily', 'combination', 'sensitive'], ingredients: ['zinc oxide', 'niacinamide'], description: 'No white cast, matte finish, reef-safe.' },
  { title: 'Ceramide Repair Night Cream', price: 45, category: 'skincare', stock: 35, skinTypes: ['dry', 'sensitive', 'normal'], ingredients: ['ceramides', 'peptides'], description: 'Rich overnight cream that restores the skin barrier.' },
  { title: 'Hyaluronic Acid Water Gel', price: 30, category: 'skincare', stock: 90, skinTypes: ['dry', 'normal', 'combination', 'sensitive'], ingredients: ['hyaluronic acid', 'betaine'], description: 'Weightless hydration that plumps and smooths fine lines.' },
  { title: 'Retinol Night Serum', price: 52, category: 'skincare', stock: 40, skinTypes: ['normal', 'combination', 'dry'], ingredients: ['retinol', 'peptides'], description: 'Encapsulated retinol for fine lines, texture and firmness.' },
  { title: 'Micellar Cleansing Water', price: 16, category: 'skincare', stock: 130, skinTypes: ['sensitive', 'all', 'dry', 'combination'], ingredients: ['micellar water', 'glycerin'], description: 'Gentle no-rinse cleanser that removes makeup and sunscreen.' },
  { title: 'Clay Purifying Face Mask', price: 21, category: 'skincare', stock: 0, skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['kaolin clay', 'tea tree oil'], description: 'Kaolin clay mask for congestion.' },
  { title: 'Velvet Matte Lipstick — Rosewood', price: 18, category: 'cosmetics', stock: 120, description: 'Long-wear, transfer-proof matte lipstick.' },
];

async function shownFor(query, uid = null) {
  const matches = await advisor.matchProducts(uid, query);
  return advisor.selectShown(matches).map(({ product }) => product.title);
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  user = await User.create({ username: 'evaluser', email: 'eval@test.com', password: 'password123' });
  await Product.insertMany(catalog.map((p) => ({ ...p, seller: user._id })));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('advisor retrieval eval', () => {
  test.each([
    ['I have oily skin and acne — what should I use?', ['Oil-Control', 'BHA']],
    ['dry skin moisturizer', ['Ceramide', 'Hyaluronic', 'Dewy', 'Vitamin C']],
    ['sunscreen for sensitive skin', ['SPF 50']],
    ['dark spots and dull skin', ['Vitamin C']],
    ['fine lines and wrinkles', ['Retinol', 'Hyaluronic']],
    ['recommend a lipstick', ['Lipstick']],
    ['makeup for oily skin', ['Matte Foundation', 'Oil-Control']],
  ])('query %j surfaces %j', async (query, expected) => {
    const titles = await shownFor(query);
    expect(titles.length).toBeGreaterThan(0);
    expect(titles.some((t) => expected.some((e) => t.includes(e)))).toBe(true);
  });

  test('never recommends out-of-stock items when in-stock matches exist', async () => {
    const titles = await shownFor('oily skin acne mask');
    expect(titles).not.toContain('Clay Purifying Face Mask');
  });

  test('irrelevant/medical queries return no products', async () => {
    expect(await shownFor('holes in your skin')).toEqual([]);
    expect(await shownFor('my car makes a noise')).toEqual([]);
  });

  test('top result is the most relevant product', async () => {
    const titles = await shownFor('I have oily skin and acne');
    expect(titles[0]).toMatch(/Oil-Control|BHA/);
  });
});
