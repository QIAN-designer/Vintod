const AppError = require('./utils/appError');
const conversationsRepo = require('../repos/conversations.repo');
const { emitToConversation, emitToUser } = require('../config/socket');
const notificationsService = require('./notifications.service');

const isValidObjectId = (value) =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value);

const getPrimaryVariant = (product) => {
  const variants = product?.variants || [];
  return variants.find((v) => v.stock > 0) || variants[0] || null;
};

const getProductPrice = (product) => {
  const variant = getPrimaryVariant(product);
  return variant ? Number(variant.price) : 0;
};

const getProductCover = (product) => {
  const variant = getPrimaryVariant(product);
  const images = variant?.images || [];
  return images.find((img) => img.isCover)?.url || images[0]?.url || null;
};

const formatUser = (user) => {
  if (!user) return null;
  return {
    id: user.id,
    username: user.profile?.username || user.email?.split('@')[0] || 'usuario',
    avatarUrl: user.profile?.avatarUrl || null,
  };
};

const formatMessage = (msg) => {
  if (!msg) return null;
  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    type: msg.type,
    content: msg.content,
    offerAmount: msg.offerAmount,
    offerStatus: msg.offerStatus,
    isRead: msg.isRead,
    createdAt: msg.createdAt,
    sender: formatUser(msg.sender),
  };
};

const formatConversation = (conv, currentUserId) => {
  const primaryVariant = getPrimaryVariant(conv.product);
  const originalPrice = getProductPrice(conv.product);
  const isBuyer = conv.buyerId === currentUserId;
  const otherUser = isBuyer ? conv.seller : conv.buyer;
  const lastMsg = conv.messages?.[0] ? formatMessage(conv.messages[0]) : null;

  return {
    id: conv.id,
    productId: conv.productId,
    buyerId: conv.buyerId,
    sellerId: conv.sellerId,
    role: isBuyer ? 'BUYER' : 'SELLER',
    agreedPrice: conv.agreedPrice ?? null,
    lastMessageAt: conv.lastMessageAt,
    createdAt: conv.createdAt,
    unreadCount: conv.unreadCount ?? 0,
    otherUser: formatUser(otherUser),
    buyer: formatUser(conv.buyer),
    seller: formatUser(conv.seller),
    product: conv.product
      ? {
          id: conv.product.id,
          title: conv.product.title,
          slug: conv.product.slug,
          status: conv.product.status,
          brand: conv.product.brand?.name || 'Vintage',
          price: originalPrice,
          variantId: primaryVariant?.id || null,
          stock: primaryVariant?.stock ?? 0,
          image: getProductCover(conv.product),
        }
      : null,
    lastMessage: lastMsg,
  };
};

const assertParticipant = (conv, userId) => {
  if (!conv) {
    throw new AppError('Conversación no encontrada.', 404);
  }
  if (conv.buyerId !== userId && conv.sellerId !== userId) {
    throw new AppError('No tienes permiso para acceder a esta conversación.', 403);
  }
};

const validateOfferAmount = (offerAmount, originalPrice) => {
  const amount = Number(offerAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError('El importe de la oferta debe ser mayor que 0 €.', 400);
  }
  if (amount >= originalPrice) {
    throw new AppError(
      `La oferta debe ser inferior al precio publicado (${originalPrice.toFixed(2)} €).`,
      400
    );
  }
  const minAllowed = Number((originalPrice * 0.5).toFixed(2));
  if (amount < minAllowed) {
    throw new AppError(
      `La oferta mínima permitida es el 50% del precio publicado (${minAllowed.toFixed(2)} €).`,
      400
    );
  }
  return Number(amount.toFixed(2));
};

const startOrGetConversation = async (userId, { productId }) => {
  if (!isValidObjectId(productId)) {
    throw new AppError('ID de producto inválido.', 400);
  }

  const product = await conversationsRepo.findProductForChat(productId);
  if (!product || !product.isActive || product.deletedAt) {
    throw new AppError('La prenda no existe o no está disponible.', 404);
  }

  if (product.sellerId === userId) {
    throw new AppError('No puedes iniciar un chat ni hacer ofertas sobre tus propias prendas.', 400);
  }

  let conv = await conversationsRepo.findByProductAndBuyer(productId, userId);
  if (!conv) {
    conv = await conversationsRepo.createConversation({
      productId,
      buyerId: userId,
      sellerId: product.sellerId,
    });
  }

  return formatConversation(conv, userId);
};

const getUserConversations = async (userId) => {
  const list = await conversationsRepo.findUserConversations(userId);
  return list.map((conv) => formatConversation(conv, userId));
};

const getConversationMessages = async (userId, conversationId) => {
  if (!isValidObjectId(conversationId)) {
    throw new AppError('ID de conversación inválido.', 400);
  }

  const conv = await conversationsRepo.findById(conversationId);
  assertParticipant(conv, userId);

  const readResult = await conversationsRepo.markMessagesAsRead(conversationId, userId);
  if (readResult.count > 0) {
    emitToConversation(conversationId, 'messages_read', {
      conversationId,
      readerId: userId,
    });
  }

  const messages = await conversationsRepo.findMessagesByConversationId(conversationId);
  return {
    conversation: formatConversation({ ...conv, unreadCount: 0 }, userId),
    messages: messages.map(formatMessage),
  };
};

const sendTextMessage = async (userId, conversationId, { content }) => {
  if (!isValidObjectId(conversationId)) {
    throw new AppError('ID de conversación inválido.', 400);
  }

  const trimmed = typeof content === 'string' ? content.trim() : '';
  if (!trimmed) {
    throw new AppError('El mensaje no puede estar vacío.', 400);
  }
  if (trimmed.length > 2000) {
    throw new AppError('El mensaje no puede superar los 2000 caracteres.', 400);
  }

  const conv = await conversationsRepo.findById(conversationId);
  assertParticipant(conv, userId);

  const message = await conversationsRepo.createMessage({
    conversationId,
    senderId: userId,
    type: 'TEXT',
    content: trimmed,
  });

  const formatted = formatMessage(message);
  const recipientId = conv.buyerId === userId ? conv.sellerId : conv.buyerId;

  emitToConversation(conversationId, 'new_message', formatted);
  emitToUser(recipientId, 'new_message', formatted);

  const senderName = formatted.sender?.username || 'Un usuario';
  const productTitle = conv.product?.title || 'tu prenda';
  await notificationsService.notifySafe({
    userId: recipientId,
    type: 'NEW_OFFER',
    title: 'Nueva oferta recibida',
    message: `${senderName} ha ofrecido ${validatedAmount.toFixed(2)} € por "${productTitle}".`,
    link: `/messages/${conversationId}`,
  });

  return formatted;
};

const sendOffer = async (userId, conversationId, { offerAmount, content }) => {
  if (!isValidObjectId(conversationId)) {
    throw new AppError('ID de conversación inválido.', 400);
  }

  const conv = await conversationsRepo.findById(conversationId);
  assertParticipant(conv, userId);

  if (!conv.product || conv.product.status !== 'available') {
    throw new AppError('Solo se pueden enviar ofertas en prendas disponibles.', 400);
  }

  const originalPrice = getProductPrice(conv.product);
  const validatedAmount = validateOfferAmount(offerAmount, originalPrice);

  // Supersede any existing PENDING offer in this conversation
  await conversationsRepo.supersedePendingOffers(conversationId);

  const trimmedNote = typeof content === 'string' && content.trim() ? content.trim() : null;
  const message = await conversationsRepo.createMessage({
    conversationId,
    senderId: userId,
    type: 'OFFER',
    content: trimmedNote,
    offerAmount: validatedAmount,
    offerStatus: 'PENDING',
  });

  const formatted = formatMessage(message);
  const recipientId = conv.buyerId === userId ? conv.sellerId : conv.buyerId;

  emitToConversation(conversationId, 'new_message', formatted);
  emitToUser(recipientId, 'new_message', formatted);

  const senderName = formatted.sender?.username || 'Un usuario';
  const productTitle = conv.product?.title || 'tu prenda';
  await notificationsService.notifySafe({
    userId: recipientId,
    type: 'NEW_OFFER',
    title: 'Nueva oferta recibida',
    message: `${senderName} ha ofrecido ${validatedAmount.toFixed(2)} € por "${productTitle}".`,
    link: `/messages/${conversationId}`,
  });

  return formatted;
};

const respondToOffer = async (
  userId,
  conversationId,
  messageId,
  { action, counterAmount, content }
) => {
  if (!isValidObjectId(conversationId) || !isValidObjectId(messageId)) {
    throw new AppError('Identificadores inválidos.', 400);
  }

  const normalizedAction = typeof action === 'string' ? action.toUpperCase() : '';
  if (!['ACCEPT', 'REJECT', 'COUNTER'].includes(normalizedAction)) {
    throw new AppError('Acción inválida. Debe ser ACCEPT, REJECT o COUNTER.', 400);
  }

  const conv = await conversationsRepo.findById(conversationId);
  assertParticipant(conv, userId);

  const offerMsg = await conversationsRepo.findMessageById(messageId);
  if (!offerMsg || offerMsg.conversationId !== conversationId) {
    throw new AppError('Oferta no encontrada en esta conversación.', 404);
  }

  if (offerMsg.type !== 'OFFER') {
    throw new AppError('El mensaje indicado no es una oferta.', 400);
  }

  if (offerMsg.senderId === userId) {
    throw new AppError('No puedes responder a tu propia oferta.', 403);
  }

  if (offerMsg.offerStatus !== 'PENDING') {
    throw new AppError('Esta oferta ya ha sido respondida.', 400);
  }

  const recipientId = conv.buyerId === userId ? conv.sellerId : conv.buyerId;

  if (normalizedAction === 'ACCEPT') {
    if (!conv.product || conv.product.status !== 'available') {
      throw new AppError('La prenda ya no está disponible para aceptar ofertas.', 400);
    }

    const updatedOffer = await conversationsRepo.updateOfferStatus(messageId, 'ACCEPTED');
    await conversationsRepo.updateAgreedPrice(conversationId, offerMsg.offerAmount);

    const payload = {
      conversationId,
      message: formatMessage(updatedOffer),
      agreedPrice: offerMsg.offerAmount,
    };

    emitToConversation(conversationId, 'offer_updated', payload);
    emitToUser(recipientId, 'offer_updated', payload);

    await notificationsService.notifySafe({
      userId: recipientId,
      type: 'OFFER_UPDATED',
      title: '¡Oferta aceptada!',
      message: `Tu oferta de ${Number(offerMsg.offerAmount).toFixed(2)} € por "${conv.product?.title || 'la prenda'}" ha sido aceptada.`,
      link: `/messages/${conversationId}`,
    });

    return payload;
  }

  if (normalizedAction === 'REJECT') {
    const updatedOffer = await conversationsRepo.updateOfferStatus(messageId, 'REJECTED');
    const payload = {
      conversationId,
      message: formatMessage(updatedOffer),
      agreedPrice: conv.agreedPrice ?? null,
    };

    emitToConversation(conversationId, 'offer_updated', payload);
    emitToUser(recipientId, 'offer_updated', payload);

    await notificationsService.notifySafe({
      userId: recipientId,
      type: 'OFFER_UPDATED',
      title: 'Oferta rechazada',
      message: `Tu oferta por "${conv.product?.title || 'la prenda'}" ha sido rechazada.`,
      link: `/messages/${conversationId}`,
    });

    return payload;
  }

  // COUNTER
  if (!conv.product || conv.product.status !== 'available') {
    throw new AppError('La prenda ya no está disponible para contraofertar.', 400);
  }

  const originalPrice = getProductPrice(conv.product);
  const validatedCounter = validateOfferAmount(counterAmount, originalPrice);

  const updatedOriginal = await conversationsRepo.updateOfferStatus(messageId, 'COUNTERED');
  const counterMsg = await conversationsRepo.createMessage({
    conversationId,
    senderId: userId,
    type: 'OFFER',
    content: typeof content === 'string' && content.trim() ? content.trim() : null,
    offerAmount: validatedCounter,
    offerStatus: 'PENDING',
  });

  const formattedOriginal = formatMessage(updatedOriginal);
  const formattedCounter = formatMessage(counterMsg);

  emitToConversation(conversationId, 'offer_updated', {
    conversationId,
    message: formattedOriginal,
    agreedPrice: conv.agreedPrice ?? null,
  });
  emitToConversation(conversationId, 'new_message', formattedCounter);
  emitToUser(recipientId, 'offer_updated', {
    conversationId,
    message: formattedOriginal,
    agreedPrice: conv.agreedPrice ?? null,
  });
  emitToUser(recipientId, 'new_message', formattedCounter);

  await notificationsService.notifySafe({
    userId: recipientId,
    type: 'OFFER_UPDATED',
    title: 'Nueva contraoferta',
    message: `Has recibido una contraoferta de ${validatedCounter.toFixed(2)} € por "${conv.product?.title || 'la prenda'}".`,
    link: `/messages/${conversationId}`,
  });

  return {
    conversationId,
    message: formattedOriginal,
    counterMessage: formattedCounter,
    agreedPrice: conv.agreedPrice ?? null,
  };
};

module.exports = {
  startOrGetConversation,
  getUserConversations,
  getConversationMessages,
  sendTextMessage,
  sendOffer,
  respondToOffer,
};
