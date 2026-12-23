const http = require('http');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { initSocket } = require('./socket');

async function start() {
  await connectDB();
  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);
  server.listen(env.port, '0.0.0.0', () => {
    console.log(`API + Socket.io listening on http://localhost:${env.port} (storage: ${env.useCloudinary ? 'cloudinary' : 'local disk'})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
