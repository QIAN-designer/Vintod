const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middlewares/auth.middleware');
const conversationsCtrl = require('../ctrls/conversations.ctrl');

router.use(authenticateJWT);

router.post('/', conversationsCtrl.startOrGetConversation);
router.get('/', conversationsCtrl.getUserConversations);
router.get('/:id/messages', conversationsCtrl.getConversationMessages);
router.post('/:id/messages', conversationsCtrl.sendTextMessage);
router.post('/:id/offers', conversationsCtrl.sendOffer);
router.patch('/:id/offers/:messageId', conversationsCtrl.respondToOffer);

module.exports = router;
