const { prisma } = require('../config/db');

const userSelect = {
  id: true,
  email: true,
  profile: {
    select: {
      username: true,
      avatarUrl: true,
    },
  },
};

const conversationInclude = {
  product: {
    include: {
      brand: { select: { name: true } },
      variants: {
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
        include: {
          images: {
            orderBy: { sortOrder: 'asc' },
          },
        },
      },
    },
  },
  buyer: { select: userSelect },
  seller: { select: userSelect },
};

const findProductForChat = async (productId) => {
  return prisma.product.findUnique({
    where: { id: productId },
    include: {
      brand: { select: { name: true } },
      variants: {
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
        },
      },
    },
  });
};

const findById = async (id) => {
  return prisma.conversation.findUnique({
    where: { id },
    include: conversationInclude,
  });
};

const findByProductAndBuyer = async (productId, buyerId) => {
  return prisma.conversation.findUnique({
    where: {
      productId_buyerId: {
        productId,
        buyerId,
      },
    },
    include: conversationInclude,
  });
};

const createConversation = async ({ productId, buyerId, sellerId }) => {
  return prisma.conversation.create({
    data: {
      productId,
      buyerId,
      sellerId,
      lastMessageAt: new Date(),
    },
    include: conversationInclude,
  });
};

const findUserConversations = async (userId) => {
  const conversations = await prisma.conversation.findMany({
    where: {
      OR: [{ buyerId: userId }, { sellerId: userId }],
    },
    include: {
      ...conversationInclude,
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: {
          sender: { select: userSelect },
        },
      },
    },
    orderBy: { lastMessageAt: 'desc' },
  });

  const convIds = conversations.map((c) => c.id);
  const unreadGroups =
    convIds.length > 0
      ? await prisma.message.groupBy({
          by: ['conversationId'],
          where: {
            conversationId: { in: convIds },
            senderId: { not: userId },
            isRead: false,
          },
          _count: { _all: true },
        })
      : [];

  const unreadMap = new Map(unreadGroups.map((g) => [g.conversationId, g._count._all]));

  return conversations.map((conv) => ({
    ...conv,
    unreadCount: unreadMap.get(conv.id) || 0,
  }));
};

const findMessagesByConversationId = async (conversationId) => {
  return prisma.message.findMany({
    where: { conversationId },
    include: {
      sender: { select: userSelect },
    },
    orderBy: { createdAt: 'asc' },
  });
};

const markMessagesAsRead = async (conversationId, readerId) => {
  return prisma.message.updateMany({
    where: {
      conversationId,
      senderId: { not: readerId },
      isRead: false,
    },
    data: { isRead: true },
  });
};

const createMessage = async ({
  conversationId,
  senderId,
  type = 'TEXT',
  content = null,
  offerAmount = null,
  offerStatus = null,
}) => {
  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId,
        senderId,
        type,
        content,
        offerAmount,
        offerStatus,
        isRead: false,
      },
      include: {
        sender: { select: userSelect },
      },
    }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    }),
  ]);
  return message;
};

const supersedePendingOffers = async (conversationId) => {
  return prisma.message.updateMany({
    where: {
      conversationId,
      type: 'OFFER',
      offerStatus: 'PENDING',
    },
    data: { offerStatus: 'COUNTERED' },
  });
};

const findMessageById = async (messageId) => {
  return prisma.message.findUnique({
    where: { id: messageId },
    include: {
      sender: { select: userSelect },
    },
  });
};

const updateOfferStatus = async (messageId, offerStatus) => {
  return prisma.message.update({
    where: { id: messageId },
    data: { offerStatus },
    include: {
      sender: { select: userSelect },
    },
  });
};

const updateAgreedPrice = async (conversationId, agreedPrice) => {
  return prisma.conversation.update({
    where: { id: conversationId },
    data: {
      agreedPrice,
      lastMessageAt: new Date(),
    },
    include: conversationInclude,
  });
};

const findAgreedConversationForBuyerAndProduct = async (buyerId, productId) => {
  return prisma.conversation.findUnique({
    where: {
      productId_buyerId: {
        productId,
        buyerId,
      },
    },
    select: {
      id: true,
      agreedPrice: true,
    },
  });
};

module.exports = {
  findProductForChat,
  findById,
  findByProductAndBuyer,
  createConversation,
  findUserConversations,
  findMessagesByConversationId,
  markMessagesAsRead,
  createMessage,
  supersedePendingOffers,
  findMessageById,
  updateOfferStatus,
  updateAgreedPrice,
  findAgreedConversationForBuyerAndProduct,
};
