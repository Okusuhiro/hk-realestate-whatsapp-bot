const crypto = require('crypto');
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
  const verifyToken = process.env.VERIFY_TOKEN;

  if (mode === 'subscribe' && verifyToken && token === verifyToken) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
}

function isValidSignature(req) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    console.error('[WEBHOOK] WHATSAPP_APP_SECRET is not set; rejecting POST request');
    return false;
  }

  const signature = req.get('x-hub-signature-256');
  if (!signature || !Buffer.isBuffer(req.rawBody)) {
    return false;
  }

  const expected =
    'sha256=' +
    crypto.createHmac('sha256', appSecret).update(req.rawBody).digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (sigBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

async function receiveMessage(req, res) {
  if (!isValidSignature(req)) {
    return res.sendStatus(403);
  }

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
    console.error('[WEBHOOK] Error processing message:', error.message);
  }
}

module.exports = {
  verify,
  receiveMessage,
};
