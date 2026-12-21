// Seeds demo creators/sellers, posts, products, follows, likes, comments and a chat.
// Usage: npm run seed   (WARNING: wipes the configured database)
const mongoose = require('mongoose');
const env = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const { User, Follow, Post, Like, Save, Comment, Conversation, Message, Notification, Product } = require('../src/models');

const img = (seed, w = 800, h = 800) => ({ url: `https://picsum.photos/seed/${seed}/${w}/${h}` });
const avatar = (seed) => `https://i.pravatar.cc/300?u=${seed}`;

async function main() {
  if (env.isProd) throw new Error('Refusing to seed in production');
  await connectDB();
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));

  const password = 'password123';
  const people = [
    { username: 'glowbymia', displayName: 'Mia Glow', category: 'cosmetics', role: 'creator', bio: 'Makeup artist ✨ Tutorials, looks & my own lip line.' },
    { username: 'coachryan', displayName: 'Coach Ryan', category: 'fitness', role: 'creator', bio: 'Strength coach. Workouts, meal plans & 12-week programs.' },
    { username: 'threadsbyzoe', displayName: 'Zoe Threads', category: 'fashion', role: 'seller', bio: 'Vintage & handmade fashion. DM me for custom sizes.' },
    { username: 'chefkai', displayName: 'Chef Kai', category: 'food', role: 'creator', bio: 'Quick, healthy recipes for busy people 🍜' },
    { username: 'demo', displayName: 'Demo User', category: '', role: 'user', bio: 'Just here to discover cool stuff.' },
    { username: 'partspro', displayName: 'PartsPro Auto', category: 'auto', role: 'seller', bio: 'OEM & aftermarket auto parts. Check fitment before ordering.' },
  ];
  const users = [];
  for (const p of people) users.push(await User.create({ ...p, email: `${p.username}@example.com`, password, avatarUrl: avatar(p.username) }));
  const [mia, ryan, zoe, kai, demo, parts] = users;

  const products = await Product.insertMany([
    { seller: mia._id, title: 'Velvet Matte Lipstick — Rosewood', price: 18, category: 'cosmetics', stock: 120, images: [img('lipstick')], description: 'Long-wear, transfer-proof matte lipstick.', affiliateUrl: 'https://example.com/shop/rosewood' },
    { seller: mia._id, title: 'Dewy Skin Primer', price: 26, category: 'cosmetics', stock: 60, images: [img('primer')], description: 'Hydrating primer for a glass-skin finish.', skinTypes: ['all', 'dry', 'normal'], ingredients: ['hyaluronic acid', 'glycerin', 'vitamin e'] },
    { seller: mia._id, title: 'Oil-Control Gel Moisturizer', price: 32, category: 'skincare', stock: 80, images: [img('moisturizer')], description: 'Lightweight gel-cream that controls shine without drying.', skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['niacinamide', 'zinc pca', 'salicylic acid'] },
    { seller: mia._id, title: 'Gentle Vitamin C Serum', price: 38, category: 'skincare', stock: 45, images: [img('serum')], description: 'Brightening serum for dullness and dark spots.', skinTypes: ['all', 'dry', 'combination'], ingredients: ['vitamin c', 'ferulic acid', 'hyaluronic acid'] },
    { seller: mia._id, title: 'SPF 50 Invisible Sunscreen', price: 24, category: 'skincare', stock: 150, images: [img('sunscreen')], description: 'No white cast, matte finish, reef-safe.', skinTypes: ['oily', 'combination', 'sensitive'], ingredients: ['zinc oxide', 'niacinamide'] },
    { seller: mia._id, title: 'Ceramide Repair Night Cream', price: 45, category: 'skincare', stock: 35, images: [img('nightcream')], description: 'Rich overnight cream that restores the skin barrier.', skinTypes: ['dry', 'sensitive', 'normal'], ingredients: ['ceramides', 'peptides', 'squalane'] },
    { seller: mia._id, title: 'Clay Purifying Face Mask', price: 21, category: 'skincare', stock: 0, images: [img('claymask')], description: 'Kaolin clay mask for congestion and blackheads.', skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['kaolin clay', 'tea tree oil'] },
    { seller: mia._id, title: 'BHA Exfoliating Toner', price: 28, category: 'skincare', stock: 65, images: [img('toner')], description: 'Daily leave-on exfoliant that unclogs pores and smooths texture.', skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['salicylic acid', 'witch hazel', 'aloe vera'] },
    { seller: mia._id, title: 'Hyaluronic Acid Water Gel', price: 30, category: 'skincare', stock: 90, images: [img('watergel')], description: 'Weightless hydration that plumps and smooths fine lines.', skinTypes: ['dry', 'normal', 'combination', 'sensitive'], ingredients: ['hyaluronic acid', 'betaine', 'panthenol'] },
    { seller: mia._id, title: 'Retinol Night Serum', price: 52, category: 'skincare', stock: 40, images: [img('retinol')], description: 'Encapsulated retinol for fine lines, texture and firmness.', skinTypes: ['normal', 'combination', 'dry'], ingredients: ['retinol', 'peptides', 'squalane'] },
    { seller: mia._id, title: 'Micellar Cleansing Water', price: 16, category: 'skincare', stock: 130, images: [img('micellar')], description: 'Gentle no-rinse cleanser that removes makeup and sunscreen.', skinTypes: ['sensitive', 'all', 'dry', 'combination'], ingredients: ['micellar water', 'glycerin', 'cucumber extract'] },
    { seller: mia._id, title: 'Green Tea Balancing Toner', price: 20, category: 'skincare', stock: 75, images: [img('greentea')], description: 'Soothing toner that calms redness and balances oil.', skinTypes: ['oily', 'combination', 'sensitive'], ingredients: ['green tea', 'centella', 'niacinamide'] },
    { seller: mia._id, title: 'Caffeine Eye Cream', price: 34, category: 'skincare', stock: 55, images: [img('eyecream')], description: 'De-puffing eye cream for dark circles and tired eyes.', skinTypes: ['all'], ingredients: ['caffeine', 'peptides', 'vitamin k'] },
    { seller: mia._id, title: 'Rosehip Face Oil', price: 29, category: 'skincare', stock: 48, images: [img('faceoil')], description: 'Cold-pressed rosehip oil rich in vitamin A for scars and texture.', skinTypes: ['dry', 'normal', 'combination'], ingredients: ['rosehip oil', 'vitamin a', 'omega fatty acids'] },
    { seller: mia._id, title: 'AHA Brightening Peel Pads', price: 36, category: 'skincare', stock: 60, images: [img('peelpads')], description: 'Pre-soaked pads with glycolic acid for glow and pigmentation.', skinTypes: ['normal', 'combination', 'dry'], ingredients: ['glycolic acid', 'lactic acid', 'licorice root'] },
    { seller: mia._id, title: 'Mineral Matte Foundation', price: 27, category: 'cosmetics', stock: 95, images: [img('foundation')], description: 'Oil-free foundation with buildable coverage, no flashback.', skinTypes: ['oily', 'combination', 'acne prone'], ingredients: ['zinc oxide', 'talc-free', 'vitamin e'] },
    { seller: mia._id, title: 'Cream Blush Stick', price: 15, category: 'cosmetics', stock: 110, images: [img('blush')], description: 'Sheer cream blush that melts into skin for a natural flush.', skinTypes: ['all'], ingredients: ['jojoba oil', 'beeswax', 'vitamin e'] },
    // Auto parts demo catalog (advisor domain pack: auto)
    { seller: parts._id, title: 'Ceramic Brake Pad Set — Front', price: 89, category: 'brakes', stock: 30, images: [img('brakepads')], description: 'Low-dust ceramic pads with shims and hardware kit.', brand: 'StopTech', compatibility: ['2018-2023 honda accord', '2018-2023 toyota camry', 'universal sedan'], },
    { seller: parts._id, title: 'Engine Air Filter — High Flow', price: 24, category: 'filters', stock: 120, images: [img('airfilter')], description: 'Washable high-flow panel filter, oiled or dry.', brand: 'K&N', compatibility: ['2015-2020 honda civic', '2015-2021 toyota corolla', 'universal compact'], },
    { seller: parts._id, title: 'Serpentine Belt — 6PK2135', price: 19, category: 'belts', stock: 200, images: [img('serpentine')], description: 'EPDM multi-rib belt, pre-tensioned spec.', brand: 'Gates', compatibility: ['2007-2017 chevrolet silverado 1500', '2007-2013 gmc sierra 1500'], },
    { seller: parts._id, title: 'LED Headlight Assembly — Driver', price: 139, category: 'lighting', stock: 25, images: [img('headlight')], description: 'DOT-compliant LED headlight unit, plug-and-play.', brand: 'DEPO', compatibility: ['2014-2019 honda fit', 'universal hatchback'], },
    { seller: parts._id, title: 'Cabin Air Filter — Carbon', price: 16, category: 'filters', stock: 150, images: [img('cabinfilter')], description: 'Activated-carbon cabin filter, allergen reduction.', brand: 'FRAM', compatibility: ['universal', 'sedan', 'suv'], },
    { seller: ryan._id, title: '12-Week Strength Program (PDF)', price: 49, category: 'fitness', stock: 999, images: [img('barbell')], description: 'Progressive overload plan with video guides.' },
    { seller: zoe._id, title: 'Hand-dyed Linen Shirt', price: 64, category: 'fashion', stock: 8, images: [img('linen')], description: 'Naturally dyed linen, relaxed fit.' },
  ]);

  const postsData = [
    [mia, 'Soft smoky eye in 5 minutes 💜 Full tutorial below! #makeup #tutorial', 'cosmetics', [img('smokyeye')], [products[0]._id]],
    [mia, 'Before / after using the new primer. Glass skin unlocked ✨ #skincare', 'cosmetics', [img('before1'), img('after1')], [products[1]._id]],
    [ryan, 'Leg day: 5x5 squats, 3x10 RDLs, 3x12 lunges. Save this! #workout #legday', 'fitness', [img('squat')], []],
    [ryan, 'High-protein meal prep for the week 🥗 #diet #mealprep', 'fitness', [img('mealprep')], [products[2]._id]],
    [zoe, 'New drop: hand-dyed linen in 4 colours. DM for sizes! #fashion #handmade', 'fashion', [img('linen2')], [products[3]._id]],
    [kai, '15-minute garlic noodles 🍜 Recipe in comments. #recipe #quickmeals', 'food', [img('noodles')], []],
    [kai, 'Sunday brunch: fluffy pancakes with berries 🥞 #brunch', 'food', [img('pancakes')], []],
    [demo, 'Just joined! Looking for skincare tips 🙌', '', [], []],
  ];
  const posts = [];
  for (const [author, text, category, images, prods] of postsData) {
    const tags = [...new Set((text.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.slice(1).toLowerCase()))];
    posts.push(await Post.create({ author: author._id, text, category, images, products: prods, tags }));
    await User.updateOne({ _id: author._id }, { $inc: { postsCount: 1 } });
  }

  const follows = [[demo, mia], [demo, ryan], [demo, kai], [mia, zoe], [zoe, mia], [ryan, kai], [kai, mia]];
  for (const [a, b] of follows) {
    await Follow.create({ follower: a._id, following: b._id });
    await User.updateOne({ _id: a._id }, { $inc: { followingCount: 1 } });
    await User.updateOne({ _id: b._id }, { $inc: { followersCount: 1 } });
    await Notification.create({ recipient: b._id, actor: a._id, type: 'follow' });
  }

  const likes = [[demo, 0], [demo, 2], [zoe, 0], [kai, 0], [mia, 4], [ryan, 5], [demo, 5]];
  for (const [u, i] of likes) {
    await Like.create({ user: u._id, post: posts[i]._id });
    await Post.updateOne({ _id: posts[i]._id }, { $inc: { likesCount: 1 } });
    await Notification.create({ recipient: posts[i].author, actor: u._id, type: 'like', post: posts[i]._id });
  }
  const comments = [[demo, 0, 'Obsessed with this look 😍'], [zoe, 0, 'Which shade is that?'], [mia, 0, '@threadsbyzoe Rosewood!'], [demo, 2, 'Trying this tomorrow 💪'], [demo, 5, 'Made it tonight, so good!']];
  for (const [u, i, text] of comments) {
    await Comment.create({ post: posts[i]._id, author: u._id, text });
    await Post.updateOne({ _id: posts[i]._id }, { $inc: { commentsCount: 1 } });
    if (!posts[i].author.equals(u._id)) await Notification.create({ recipient: posts[i].author, actor: u._id, type: 'comment', post: posts[i]._id, text });
  }
  await Save.create({ user: demo._id, post: posts[0]._id });
  await Save.create({ user: demo._id, post: posts[2]._id });
  await Post.updateMany({ _id: { $in: [posts[0]._id, posts[2]._id] } }, { $inc: { savesCount: 1 } });

  const conv = await Conversation.create({ participants: [demo._id, mia._id], participantsKey: Conversation.keyFor(demo._id, mia._id) });
  const msgs = [[demo, 'Hi Mia! Is the Rosewood lipstick good for warm skin tones?'], [mia, 'Hey! Yes, it looks amazing on warm undertones 💄'], [demo, 'Ordering it now, thanks!']];
  let last;
  for (const [sender, text] of msgs) last = await Message.create({ conversation: conv._id, sender: sender._id, text, readAt: new Date() });
  conv.lastMessage = { text: last.text, sender: last.sender, createdAt: last.createdAt };
  conv.lastMessageAt = last.createdAt;
  await conv.save();

  console.log(`Seeded ${users.length} users, ${posts.length} posts, ${products.length} products.`);
  console.log(`Log in with any of: ${people.map((p) => p.username).join(', ')}  /  password: ${password}`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
