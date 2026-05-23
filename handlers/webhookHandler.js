const { handleMessage } = require('./conversationHandler');
const {
  sendWhatsAppMessage,
  markAsRead,
  sendTypingIndicator,
} = require('../services/whatsappService');

function verify(req, res) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
}

async function receiveMessage(req, res) {
  res.status(200).send('EVENT_RECEIVED');

  try {
    if (req.body.object !== 'whatsapp_business_account') {
      return;
    }

    const messages = req.body?.entry?.[0]?.changes?.[0]?.value?.messages;
    if (!messages || messages.length === 0) {
      return;
    }

    const message = messages[0];
    const messageId = message.id;
    const from = message.from;
    const type = message.type;
    const body = message.text?.body;

    if (type !== 'text') {
      await markAsRead(messageId);
      return;
    }

    await sendTypingIndicator(from);

    const reply = await handleMessage(from, (body || '').trim());
    await sendWhatsAppMessage(from, reply);
    await markAsRead(messageId);
  } catch (error) {
    console.error('[WEBHOOK] Error processing message:', error);
  }
}

module.exports = {
  verify,
  receiveMessage,
};
