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
  ];
  const users = [];
  for (const p of people) users.push(await User.create({ ...p, email: `${p.username}@example.com`, password, avatarUrl: avatar(p.username) }));
  const [mia, ryan, zoe, kai, demo] = users;

  const products = await Product.insertMany([
    { seller: mia._id, title: 'Velvet Matte Lipstick — Rosewood', price: 18, category: 'cosmetics', stock: 120, images: [img('lipstick')], description: 'Long-wear, transfer-proof matte lipstick.', affiliateUrl: 'https://example.com/shop/rosewood' },
    { seller: mia._id, title: 'Dewy Skin Primer', price: 26, category: 'cosmetics', stock: 60, images: [img('primer')], description: 'Hydrating primer for a glass-skin finish.' },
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
