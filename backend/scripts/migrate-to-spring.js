// One-off migration: copy Atlas `vibe` (Node/Mongoose format) -> local `vibe_spring`
// (Spring Data format), converting plain ObjectId refs into Spring @DBRef objects.
// Usage: node scripts/migrate-to-spring.js
const { MongoClient, ObjectId } = require('mongodb');

const SRC = 'mongodb+srv://agent:upKUTngqk7DPAaX9@ecommerce.jmm4l.mongodb.net/vibe?retryWrites=true&w=majority';
const DST = 'mongodb://127.0.0.1:27017/vibe_spring';

const dbref = (coll, id) => ({ $ref: coll, $id: id });
const isOid = v => v instanceof ObjectId;
const toRef = coll => v => (isOid(v) ? dbref(coll, v) : v);
const toRefArr = coll => arr => (Array.isArray(arr) ? arr.map(toRef(coll)) : arr);

// collection -> { sourceName, fields: {path: converter} } ; path "x.$" = array elements
const PLAN = {
  users:          { src: 'users',          fields: {} },
  posts:          { src: 'posts',          fields: { author: toRef('users'), 'products.$': toRef('products') } },
  products:       { src: 'products',       fields: { seller: toRef('users') } },
  comments:       { src: 'comments',       fields: { post: toRef('posts'), author: toRef('users') } },
  conversations:  { src: 'conversations',  fields: { 'participants.$': toRef('users'), 'lastMessage.sender': toRef('users') } },
  messages:       { src: 'messages',       fields: { conversation: toRef('conversations'), sender: toRef('users') } },
  notifications:  { src: 'notifications',  fields: { recipient: toRef('users'), actor: toRef('users'), post: toRef('posts'), conversation: toRef('conversations') } },
  likes:          { src: 'likes',          fields: { user: toRef('users'), post: toRef('posts') } },
  saves:          { src: 'saves',          fields: { user: toRef('users'), post: toRef('posts') } },
  follows:        { src: 'follows',        fields: { follower: toRef('users'), following: toRef('users') } },
  advisorThreads: { src: 'advisorthreads', fields: { user: toRef('users') } },
};

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}
function setPath(obj, path, value) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur == null) return;
    cur = cur[parts[i]];
  }
  if (cur != null) cur[parts[parts.length - 1]] = value;
}

function convert(doc, fields) {
  const out = { ...doc };
  delete out.__v;
  for (const [path, fn] of Object.entries(fields)) {
    if (path.endsWith('.$')) {
      const base = path.slice(0, -2);
      const arr = getPath(out, base);
      if (Array.isArray(arr)) setPath(out, base, arr.map(fn));
    } else {
      const v = getPath(out, path);
      if (v !== undefined) setPath(out, path, fn(v));
    }
  }
  return out;
}

(async () => {
  const src = new MongoClient(SRC);
  const dst = new MongoClient(DST);
  await src.connect(); await dst.connect();
  const sdb = src.db('vibe');
  const ddb = dst.db('vibe_spring');

  for (const [name, cfg] of Object.entries(PLAN)) {
    const docs = await sdb.collection(cfg.src).find({}).toArray();
    const converted = docs.map(d => convert(d, cfg.fields));
    await ddb.collection(name).deleteMany({});
    if (converted.length) await ddb.collection(name).insertMany(converted);
    console.log(`${cfg.src} -> ${name}: ${converted.length} docs`);
  }
  await src.close(); await dst.close();
  console.log('done');
})().catch(e => { console.error(e); process.exit(1); });
