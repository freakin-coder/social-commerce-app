const { Notification } = require('../models');
const { emitToUser } = require('./realtime');
const { serializeNotification } = require('./serializers');

async function notify({ recipient, actor, type, post, conversation, text = '' }) {
  if (String(recipient) === String(actor._id || actor)) return null;
  const doc = await Notification.create({ recipient, actor: actor._id || actor, type, post, conversation, text: text.slice(0, 200) });
  await doc.populate('actor', 'username displayName avatarUrl');
  const payload = serializeNotification(doc);
  emitToUser(recipient, 'notification:new', payload);
  return payload;
}

module.exports = { notify };
