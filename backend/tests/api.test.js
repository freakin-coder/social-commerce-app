process.env.NODE_ENV = 'test';
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');
const { startTestServer } = require('./setup');

let srv;
let api;
let alice;
let bob;

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

async function signup(username) {
  const res = await api.post('/api/auth/signup').send({ email: `${username}@test.com`, username, password: 'secret123' });
  expect(res.status).toBe(201);
  return { token: res.body.token, user: res.body.user, auth: { Authorization: `Bearer ${res.body.token}` } };
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const s = ioClient(srv.url, { auth: { token }, transports: ['websocket'], forceNew: true });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

const waitFor = (socket, event, predicate = () => true, ms = 5000) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), ms);
    const handler = (payload) => {
      if (!predicate(payload)) return;
      clearTimeout(t);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });

beforeAll(async () => {
  srv = await startTestServer();
  api = request(srv.app);
  alice = await signup('alice');
  bob = await signup('bob');
});

afterAll(async () => {
  await srv.stop();
});

describe('auth', () => {
  test('rejects duplicate username and bad login', async () => {
    const dup = await api.post('/api/auth/signup').send({ email: 'x@test.com', username: 'alice', password: 'secret123' });
    expect(dup.status).toBe(409);
    const bad = await api.post('/api/auth/login').send({ identifier: 'alice', password: 'nope' });
    expect(bad.status).toBe(401);
  });

  test('reserves usernames that collide with /api/users routes', async () => {
    const res = await api.post('/api/auth/signup').send({ email: 'o@test.com', username: 'online', password: 'secret123' });
    expect(res.status).toBe(400);
    const rename = await api.patch('/api/users/me').set(alice.auth).send({ username: 'me' });
    expect(rename.status).toBe(400);
  });

  test('login by username or email and /me', async () => {
    const byName = await api.post('/api/auth/login').send({ identifier: 'alice', password: 'secret123' });
    expect(byName.status).toBe(200);
    const byEmail = await api.post('/api/auth/login').send({ identifier: 'ALICE@test.com', password: 'secret123' });
    expect(byEmail.status).toBe(200);
    const me = await api.get('/api/auth/me').set(alice.auth);
    expect(me.body.user.username).toBe('alice');
    expect(me.body.user.email).toBe('alice@test.com');
    expect((await api.get('/api/auth/me')).status).toBe(401);
  });

  test('forgot + reset password flow', async () => {
    const carol = await signup('carol');
    const forgot = await api.post('/api/auth/forgot-password').send({ email: 'carol@test.com' });
    expect(forgot.body.devResetToken).toBeTruthy();
    const unknown = await api.post('/api/auth/forgot-password').send({ email: 'nobody@test.com' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.devResetToken).toBeUndefined();
    const reset = await api.post('/api/auth/reset-password').send({ token: forgot.body.devResetToken, password: 'newpass123' });
    expect(reset.status).toBe(200);
    expect((await api.post('/api/auth/reset-password').send({ token: forgot.body.devResetToken, password: 'again123' })).status).toBe(400);
    expect((await api.post('/api/auth/login').send({ identifier: 'carol', password: 'newpass123' })).status).toBe(200);
    expect(carol.user.username).toBe('carol');
  });
});

describe('profiles & follows', () => {
  test('edit profile and view other profile', async () => {
    const res = await api.patch('/api/users/me').set(alice.auth).send({ bio: 'Makeup artist', displayName: 'Alice A', category: 'cosmetics', role: 'creator' });
    expect(res.status).toBe(200);
    expect(res.body.user.bio).toBe('Makeup artist');
    const view = await api.get('/api/users/alice').set(bob.auth);
    expect(view.body.user.displayName).toBe('Alice A');
    expect(view.body.user.isMe).toBe(false);
  });

  test('follow / unfollow updates counts and is idempotent', async () => {
    await api.post('/api/users/alice/follow').set(bob.auth).expect(200);
    const again = await api.post('/api/users/alice/follow').set(bob.auth).expect(200);
    expect(again.body.followersCount).toBe(1);
    const followers = await api.get('/api/users/alice/followers');
    expect(followers.body.items.map((u) => u.username)).toEqual(['bob']);
    const following = await api.get('/api/users/bob/following');
    expect(following.body.items.map((u) => u.username)).toEqual(['alice']);
    expect((await api.post('/api/users/bob/follow').set(bob.auth)).status).toBe(400);
    const notes = await api.get('/api/notifications').set(alice.auth);
    expect(notes.body.items[0].type).toBe('follow');
    expect(notes.body.items[0].actor.username).toBe('bob');
  });

  test('search users', async () => {
    const res = await api.get('/api/users?q=ali').set(bob.auth);
    expect(res.body.items.map((u) => u.username)).toContain('alice');
  });
});

describe('uploads, posts, likes, comments, saves', () => {
  let postId;
  let imageUrl;

  test('upload image to local storage and fetch it', async () => {
    const res = await api.post('/api/uploads').set(alice.auth).attach('images', PNG_1PX, { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    imageUrl = res.body.items[0].url;
    expect(imageUrl).toMatch(/^\/uploads\//);
    await api.get(imageUrl).expect(200);
    const bad = await api.post('/api/uploads').set(alice.auth).attach('images', Buffer.from('hi'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(bad.status).toBe(400);
  });

  test('create, edit post with hashtags', async () => {
    const empty = await api.post('/api/posts').set(alice.auth).send({ text: '  ' });
    expect(empty.status).toBe(400);
    const res = await api.post('/api/posts').set(alice.auth).send({ text: 'Smoky eye #makeup #Beauty', images: [{ url: imageUrl }], category: 'Cosmetics' });
    expect(res.status).toBe(201);
    postId = res.body.post.id;
    expect(res.body.post.tags).toEqual(['makeup', 'beauty']);
    expect(res.body.post.category).toBe('cosmetics');
    const forbidden = await api.patch(`/api/posts/${postId}`).set(bob.auth).send({ text: 'hack' });
    expect(forbidden.status).toBe(403);
    const edit = await api.patch(`/api/posts/${postId}`).set(alice.auth).send({ text: 'Smoky eye v2 #makeup' });
    expect(edit.body.post.text).toBe('Smoky eye v2 #makeup');
    expect(edit.body.post.tags).toEqual(['makeup']);
  });

  test('like, comment, save + notifications', async () => {
    await api.post(`/api/posts/${postId}/like`).set(bob.auth).expect(200);
    const like2 = await api.post(`/api/posts/${postId}/like`).set(bob.auth);
    expect(like2.body.likesCount).toBe(1);
    const c = await api.post(`/api/posts/${postId}/comments`).set(bob.auth).send({ text: 'Gorgeous!' });
    expect(c.status).toBe(201);
    await api.post(`/api/posts/${postId}/save`).set(bob.auth).expect(200);

    const post = await api.get(`/api/posts/${postId}`).set(bob.auth);
    expect(post.body.post).toMatchObject({ likesCount: 1, commentsCount: 1, savesCount: 1, liked: true, saved: true });

    const saved = await api.get('/api/posts/saved').set(bob.auth);
    expect(saved.body.items.map((p) => p.id)).toEqual([postId]);

    const comments = await api.get(`/api/posts/${postId}/comments`);
    expect(comments.body.items[0].text).toBe('Gorgeous!');

    const notes = await api.get('/api/notifications').set(alice.auth);
    expect(notes.body.items.map((n) => n.type)).toEqual(['comment', 'like', 'follow']);
    expect((await api.get('/api/notifications/unread-count').set(alice.auth)).body.count).toBe(3);
    await api.post('/api/notifications/read-all').set(alice.auth).expect(200);
    expect((await api.get('/api/notifications/unread-count').set(alice.auth)).body.count).toBe(0);

    await api.delete(`/api/posts/${postId}/like`).set(bob.auth).expect(200);
    await api.delete(`/api/posts/${postId}/save`).set(bob.auth).expect(200);
    const after = await api.get(`/api/posts/${postId}`).set(bob.auth);
    expect(after.body.post).toMatchObject({ likesCount: 0, savesCount: 0, liked: false, saved: false });
  });

  test('feed cursor pagination and following scope', async () => {
    for (let i = 0; i < 5; i++) await api.post('/api/posts').set(bob.auth).send({ text: `bob post ${i}` });
    const p1 = await api.get('/api/posts?limit=4');
    expect(p1.body.items).toHaveLength(4);
    expect(p1.body.nextCursor).toBeTruthy();
    const p2 = await api.get(`/api/posts?limit=4&cursor=${p1.body.nextCursor}`);
    expect(p2.body.items).toHaveLength(2);
    expect(p2.body.nextCursor).toBeNull();
    const ids = [...p1.body.items, ...p2.body.items].map((p) => p.id);
    expect(new Set(ids).size).toBe(6);

    // alice follows nobody, so her following feed only has her own posts
    const aliceFeed = await api.get('/api/posts?scope=following').set(alice.auth);
    expect(aliceFeed.body.items.every((p) => p.author.username === 'alice')).toBe(true);
    // bob follows alice
    const bobFeed = await api.get('/api/posts?scope=following&limit=50').set(bob.auth);
    expect(bobFeed.body.items).toHaveLength(6);
    expect((await api.get('/api/users/bob/posts')).body.items).toHaveLength(5);
  });

  test('deleting a post keeps images another post still references', async () => {
    const up = await api.post('/api/uploads').set(alice.auth).attach('images', PNG_1PX, { filename: 'b.png', contentType: 'image/png' });
    const image = up.body.items[0];
    const mine = await api.post('/api/posts').set(alice.auth).send({ text: 'shared pic', images: [image] });
    const copy = await api.post('/api/posts').set(bob.auth).send({ text: 'copied pic', images: [image] });
    await api.delete(`/api/posts/${copy.body.post.id}`).set(bob.auth).expect(200);
    await api.get(image.url).expect(200);
    await api.delete(`/api/posts/${mine.body.post.id}`).set(alice.auth).expect(200);
    await new Promise((r) => setTimeout(r, 50));
    await api.get(image.url).expect(404);
  });

  test('delete post removes it', async () => {
    await api.delete(`/api/posts/${postId}`).set(bob.auth).expect(403);
    await api.delete(`/api/posts/${postId}`).set(alice.auth).expect(200);
    await api.get(`/api/posts/${postId}`).expect(404);
    expect((await api.get('/api/users/alice')).body.user.postsCount).toBe(0);
  });
});

describe('commerce layer', () => {
  test('product CRUD, shop listing and tagging in posts', async () => {
    const res = await api.post('/api/products').set(alice.auth).send({ title: 'Velvet Lipstick', price: 19.99, category: 'Cosmetics', affiliateUrl: 'https://shop.example.com/lip' });
    expect(res.status).toBe(201);
    const id = res.body.product.id;
    const bad = await api.post('/api/products').set(alice.auth).send({ title: 'x', price: -1 });
    expect(bad.status).toBe(400);
    const badCurrency = await api.post('/api/products').set(alice.auth).send({ title: 'x', price: 1, currency: '123' });
    expect(badCurrency.status).toBe(400);
    const patch = await api.patch(`/api/products/${id}`).set(alice.auth).send({ price: 24 });
    expect(patch.body.product).toMatchObject({ price: 24, title: 'Velvet Lipstick', category: 'cosmetics' });
    await api.patch(`/api/products/${id}`).set(bob.auth).send({ price: 1 }).expect(403);
    const shop = await api.get('/api/users/alice/products');
    expect(shop.body.items).toHaveLength(1);
    const post = await api.post('/api/posts').set(alice.auth).send({ text: 'Wearing my lipstick', products: [id] });
    expect(post.body.post.products[0].title).toBe('Velvet Lipstick');
    const list = await api.get('/api/products?category=cosmetics');
    expect(list.body.items).toHaveLength(1);
  });
});

describe('real-time chat', () => {
  test('messages, typing, read receipts, presence and notifications over socket.io', async () => {
    const sa = await connect(alice.token);
    const presence = waitFor(sa, 'presence', (p) => p.userId === bob.user.id && p.online);
    const sb = await connect(bob.token);
    await presence;

    const conv = await api.post('/api/chat/conversations').set(alice.auth).send({ userId: bob.user.id });
    expect(conv.status).toBe(200);
    const conversationId = conv.body.conversation.id;
    expect(conv.body.conversation.otherUser.username).toBe('bob');
    expect(conv.body.conversation.otherUser.isOnline).toBe(true);
    const same = await api.post('/api/chat/conversations').set(bob.auth).send({ userId: alice.user.id });
    expect(same.body.conversation.id).toBe(conversationId);

    const typing = waitFor(sb, 'typing', (t) => t.isTyping);
    sa.emit('typing:start', { conversationId });
    expect(await typing).toMatchObject({ conversationId, userId: alice.user.id });

    const incoming = waitFor(sb, 'message:new');
    const notif = waitFor(sb, 'notification:new', (n) => n.type === 'message');
    const ack = await new Promise((r) => sa.emit('message:send', { conversationId, text: 'Hi Bob!' }, r));
    expect(ack.ok).toBe(true);
    const got = await incoming;
    expect(got.message.text).toBe('Hi Bob!');
    expect(got.message.createdAt).toBeTruthy();
    expect(got.conversation.unreadCount).toBe(1);
    expect((await notif).actor.username).toBe('alice');
    // Message notifications are counted by the chat badge, not the notifications badge
    expect((await api.get('/api/notifications/unread-count').set(bob.auth)).body.count).toBe(0);

    // REST send also fans out over sockets
    const incoming2 = waitFor(sa, 'message:new');
    await api.post(`/api/chat/conversations/${conversationId}/messages`).set(bob.auth).send({ text: 'Hey Alice' }).expect(201);
    expect((await incoming2).message.text).toBe('Hey Alice');

    expect((await api.get('/api/chat/unread-count').set(bob.auth)).body.count).toBe(1);
    const read = waitFor(sa, 'message:read');
    await api.post(`/api/chat/conversations/${conversationId}/read`).set(bob.auth).expect(200);
    expect((await read).readerId).toBe(bob.user.id);
    expect((await api.get('/api/chat/unread-count').set(bob.auth)).body.count).toBe(0);

    const msgs = await api.get(`/api/chat/conversations/${conversationId}/messages`).set(alice.auth);
    expect(msgs.body.items.map((m) => m.text)).toEqual(['Hey Alice', 'Hi Bob!']);
    const list = await api.get('/api/chat/conversations').set(alice.auth);
    expect(list.body.items[0].lastMessage.text).toBe('Hey Alice');

    // outsiders can't read the conversation
    const carol = await api.post('/api/auth/login').send({ identifier: 'carol', password: 'newpass123' });
    await api.get(`/api/chat/conversations/${conversationId}/messages`).set({ Authorization: `Bearer ${carol.body.token}` }).expect(404);

    const offline = waitFor(sa, 'presence', (p) => p.userId === bob.user.id && !p.online);
    sb.disconnect();
    expect((await offline).lastSeenAt).toBeTruthy();
    sa.disconnect();
  });

  test('malformed presence:query payloads do not crash the server', async () => {
    const s = await connect(alice.token);
    const ack = await new Promise((r) => s.emit('presence:query', null, r));
    expect(ack).toEqual({});
    const health = await api.get('/api/health');
    expect(health.status).toBe(200);
    s.disconnect();
  });

  test('rejects socket without valid token', async () => {
    await expect(connect('bad-token')).rejects.toThrow('unauthorized');
  });
});
