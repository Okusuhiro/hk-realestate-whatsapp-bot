const express = require('express');
const webhookHandler = require('../handlers/webhookHandler');

const router = express.Router();

router.get('/', webhookHandler.verify);
router.post('/', webhookHandler.receiveMessage);

module.exports = router;
