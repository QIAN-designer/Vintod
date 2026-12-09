const AppError = require('./utils/appError');
const notificationsRepo = require('../repos/notifications.repo');
const { emitToUser } = require('../config/socket');

const isValidObjectId = (value) =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value);

const createNotification = async ({ userId, type, title, message, link = null }) => {
  if (!userId || !isValidObjectId(userId)) {
    throw new AppError('userId inválido para notificación.', 400);
  }

  const notification = await notificationsRepo.createNotification({
    userId,
    type,
    title,
    message,
    link,
  });

  emitToUser(userId, 'new_notification', notification);
  return notification;
};

/**
 * Crea y emite una notificación sin interrumpir el flujo principal si ocurre un fallo.
 */
const notifySafe = async (payload) => {
  try {
    return await createNotification(payload);
  } catch (err) {
    console.error('[Notifications] Error creando notificación:', err.message);
    return null;
  }
};

const getUserNotifications = async (userId) => {
  const [notifications, unreadCount] = await Promise.all([
    notificationsRepo.findByUserId(userId, 30),
    notificationsRepo.countUnreadByUserId(userId),
  ]);

  return {
    notifications,
    unreadCount,
  };
};

const markAsRead = async (notificationId, userId) => {
  if (!isValidObjectId(notificationId)) {
    throw new AppError('ID de notificación inválido.', 400);
  }

  const existing = await notificationsRepo.findById(notificationId);
  if (!existing) {
    throw new AppError('Notificación no encontrada.', 404);
  }

  // Validación ABAC: solo el propietario puede marcar su notificación como leída
  if (existing.userId !== userId) {
    throw new AppError('No tienes permiso para modificar esta notificación.', 403);
  }

  if (existing.isRead) {
    return existing;
  }

  return await notificationsRepo.markAsRead(notificationId);
};

const markAllAsRead = async (userId) => {
  const result = await notificationsRepo.markAllAsRead(userId);
  return {
    updatedCount: result.count,
  };
};

module.exports = {
  createNotification,
  notifySafe,
  getUserNotifications,
  markAsRead,
  markAllAsRead,
};
