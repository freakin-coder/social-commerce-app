const http = require('http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');
const { initSocket } = require('../src/socket');

// Starts an in-memory MongoDB plus a real HTTP + Socket.io server on a random port.
async function startTestServer() {
  const mongo = await MongoMemoryServer.create(
    process.env.MONGOMS_SYSTEM_BINARY ? { binary: { systemBinary: process.env.MONGOMS_SYSTEM_BINARY } } : {}
  );
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const app = createApp();
  const server = http.createServer(app);
  const io = initSocket(server);
  await new Promise((r) => server.listen(0, r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    app,
    url,
    async stop() {
      io.close();
      await new Promise((r) => server.close(r));
      await mongoose.disconnect();
      await mongo.stop();
    },
  };
}

module.exports = { startTestServer };
