const { prisma } = require('../config/db');

const createNotification = async ({ userId, type, title, message, link = null }) => {
  return await prisma.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      link,
    },
  });
};

const findByUserId = async (userId, limit = 30) => {
  return await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
};

const countUnreadByUserId = async (userId) => {
  return await prisma.notification.count({
    where: { userId, isRead: false },
  });
};

const findById = async (id) => {
  return await prisma.notification.findUnique({
    where: { id },
  });
};

const markAsRead = async (id) => {
  return await prisma.notification.update({
    where: { id },
    data: { isRead: true },
  });
};

const markAllAsRead = async (userId) => {
  return await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
};

module.exports = {
  createNotification,
  findByUserId,
  countUnreadByUserId,
  findById,
  markAsRead,
  markAllAsRead,
};
