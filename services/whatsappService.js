require('dotenv').config();

const axios = require('axios');

const { PHONE_NUMBER_ID, ACCESS_TOKEN } = process.env;

function getMessagesUrl() {
  return `https://graph.facebook.com/v19.0/${PHONE_NUMBER_ID}/messages`;
}

function getHeaders() {
  return {
    Authorization: `Bearer ${ACCESS_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

async function sendWhatsAppMessage(to, message) {
  try {
    await axios.post(
      getMessagesUrl(),
      {
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: {
          body: message,
          preview_url: false,
        },
      },
      { headers: getHeaders() }
    );

    const preview = (message || '').slice(0, 60);
    console.log(`[SENT] to: ${to} | message: ${preview}`);
    return true;
  } catch (error) {
    const errorBody = error.response?.data ?? error.message;
    console.error('[SENT] Failed:', errorBody);
    return false;
  }
}

async function markAsRead(messageId) {
  try {
    await axios.post(
      getMessagesUrl(),
      {
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: messageId,
      },
      { headers: getHeaders() }
    );

    console.log(`[READ] message_id: ${messageId}`);
    return true;
  } catch (error) {
    const errorBody = error.response?.data ?? error.message;
    console.error(`[READ] Failed for message_id ${messageId}:`, errorBody);
    return false;
  }
}

async function sendTypingIndicator(to) {
  try {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return true;
  } catch (error) {
    console.error(`[TYPING] Failed for ${to}:`, error.message);
    return false;
  }
}

module.exports = {
  sendWhatsAppMessage,
  markAsRead,
  sendTypingIndicator,
};
