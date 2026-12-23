// Holds the Socket.io server and online-presence state so REST routes can push events.
let io = null;
const onlineCounts = new Map(); // userId -> number of open sockets

const setIO = (server) => {
  io = server;
};
const getIO = () => io;

const userRoom = (userId) => `user:${userId}`;

function emitToUser(userId, event, payload) {
  if (io) io.to(userRoom(String(userId))).emit(event, payload);
}

function markOnline(userId) {
  const id = String(userId);
  const n = (onlineCounts.get(id) || 0) + 1;
  onlineCounts.set(id, n);
  return n === 1; // true when user just came online
}

function markOffline(userId) {
  const id = String(userId);
  const n = (onlineCounts.get(id) || 1) - 1;
  if (n <= 0) {
    onlineCounts.delete(id);
    return true; // true when user just went offline
  }
  onlineCounts.set(id, n);
  return false;
}

const isOnline = (userId) => onlineCounts.has(String(userId));
const onlineUserIds = () => [...onlineCounts.keys()];

module.exports = { setIO, getIO, userRoom, emitToUser, markOnline, markOffline, isOnline, onlineUserIds };
