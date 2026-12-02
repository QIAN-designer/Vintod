const conversationsService = require('../services/conversations.service');

const startOrGetConversation = async (req, res, next) => {
  try {
    const data = await conversationsService.startOrGetConversation(req.user.id, req.body || {});
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getUserConversations = async (req, res, next) => {
  try {
    const data = await conversationsService.getUserConversations(req.user.id);
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

const getConversationMessages = async (req, res, next) => {
  try {
    const data = await conversationsService.getConversationMessages(
      req.user.id,
      req.params.id
    );
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const sendTextMessage = async (req, res, next) => {
  try {
    const data = await conversationsService.sendTextMessage(
      req.user.id,
      req.params.id,
      req.body || {}
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const sendOffer = async (req, res, next) => {
  try {
    const data = await conversationsService.sendOffer(
      req.user.id,
      req.params.id,
      req.body || {}
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const respondToOffer = async (req, res, next) => {
  try {
    const data = await conversationsService.respondToOffer(
      req.user.id,
      req.params.id,
      req.params.messageId,
      req.body || {}
    );
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  startOrGetConversation,
  getUserConversations,
  getConversationMessages,
  sendTextMessage,
  sendOffer,
  respondToOffer,
};
