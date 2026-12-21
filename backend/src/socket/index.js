const { Server } = require('socket.io');
const env = require('../config/env');
const { User } = require('../models');
const { verifyToken } = require('../middleware/auth');
const realtime = require('../services/realtime');
const chat = require('../services/chat');

/*
 * Client -> server events
 *   message:send   { conversationId, text, imageUrl }  (ack: { ok, message } | { ok:false, error })
 *   message:read   { conversationId }
 *   typing:start   { conversationId }
 *   typing:stop    { conversationId }
 *   presence:query { userIds }                         (ack: { [userId]: boolean })
 * Server -> client events
 *   message:new, message:read, typing, presence, notification:new
 */
function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.corsOrigins.includes('*') ? true : env.corsOrigins, credentials: true },
  });
  realtime.setIO(io);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('unauthorized'));
      const payload = verifyToken(token);
      const user = await User.findById(payload.sub);
      if (!user) return next(new Error('unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(realtime.userRoom(userId));
    if (realtime.markOnline(userId)) io.emit('presence', { userId, online: true });

    const safe = (handler) => async (payload = {}, ack) => {
      try {
        const result = await handler(payload);
        if (typeof ack === 'function') ack({ ok: true, ...result });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    };

    socket.on(
      'message:send',
      safe(async ({ conversationId, text, imageUrl }) => ({
        message: await chat.sendMessage({ conversationId, sender: socket.user, text, imageUrl }),
      }))
    );

    socket.on('message:read', safe(({ conversationId }) => chat.markRead(conversationId, socket.user._id)));

    const relayTyping = (isTyping) =>
      safe(async ({ conversationId }) => {
        const conv = await chat.loadConversationFor(conversationId, socket.user._id);
        const other = conv.participants.find((p) => String(p) !== userId);
        realtime.emitToUser(other, 'typing', { conversationId: String(conv._id), userId, isTyping });
        return {};
      });
    socket.on('typing:start', relayTyping(true));
    socket.on('typing:stop', relayTyping(false));

    socket.on('presence:query', (payload, ack) => {
      const ids = Array.isArray(payload?.userIds) ? payload.userIds.filter((id) => typeof id === 'string').slice(0, 200) : [];
      if (typeof ack === 'function') ack(Object.fromEntries(ids.map((id) => [id, realtime.isOnline(id)])));
    });

    socket.on('disconnect', async () => {
      if (realtime.markOffline(userId)) {
        const lastSeenAt = new Date();
        io.emit('presence', { userId, online: false, lastSeenAt });
        await User.updateOne({ _id: userId }, { $set: { lastSeenAt } }).catch(() => {});
      }
    });
  });

  return io;
}

module.exports = { initSocket };
