const express = require('express');
const { rateLimit } = require('express-rate-limit');
const webhookHandler = require('../handlers/webhookHandler');

const router = express.Router();

const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

router.get('/', webhookHandler.verify);
router.post('/', webhookLimiter, webhookHandler.receiveMessage);

module.exports = router;
