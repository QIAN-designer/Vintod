const { Server } = require('socket.io');
const { prisma } = require('./db');
const backlistRepo = require('../repos/backlist.repo');
const { verifyAccessToken } = require('../utils/jwt.util');

let ioInstance = null;

const isAllowedOrigin = (origin, allowedOrigins) => {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  if (process.env.NODE_ENV !== 'production') {
    return /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(
      origin
    );
  }
  return false;
};

const parseCookies = (cookieHeader = '') => {
  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((acc, part) => {
      const idx = part.indexOf('=');
      if (idx > -1) {
        const key = decodeURIComponent(part.slice(0, idx).trim());
        const val = decodeURIComponent(part.slice(idx + 1).trim());
        acc[key] = val;
      }
      return acc;
    }, {});
};

const extractTokenFromSocket = (socket) => {
  const authToken = socket.handshake?.auth?.token;
  if (authToken) return authToken.replace(/^Bearer\s+/i, '');

  const headerAuth = socket.handshake?.headers?.authorization;
  if (headerAuth && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7);
  }

  const cookies = parseCookies(socket.handshake?.headers?.cookie || '');
  return (
    cookies.cookie_access ||
    cookies.access_token ||
    cookies.cookie_acces ||
    cookies.jwt_token ||
    cookies.accessToken ||
    null
  );
};

const initSocket = (httpServer) => {
  const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:4200',
    'http://localhost:4200',
    'http://127.0.0.1:4200',
  ];

  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin, allowedOrigins)) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin not allowed'));
      },
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = extractTokenFromSocket(socket);
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const decoded = verifyAccessToken(token);
      const userId = decoded.id || decoded.userId || decoded.sub;
      if (!userId) {
        return next(new Error('Invalid token payload'));
      }
      const isRevoked = await backlistRepo.isTokenInBacklist(token);
      if (isRevoked) {
        return next(new Error('Token revoked'));
      }
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, isActive: true, deletedAt: true },
      });
      if (!user || !user.isActive || user.deletedAt) {
        return next(new Error('User inactive or deleted'));
      }
      socket.userId = userId;
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(`user:${userId}`);

    socket.on('join_conversation', async (conversationId) => {
      if (!conversationId || typeof conversationId !== 'string') return;
      try {
        const conv = await prisma.conversation.findUnique({
          where: { id: conversationId },
          select: { buyerId: true, sellerId: true },
        });
        if (conv && (conv.buyerId === userId || conv.sellerId === userId)) {
          socket.join(`conversation:${conversationId}`);
        }
      } catch {
        // Ignore invalid ObjectId
      }
    });

    socket.on('leave_conversation', (conversationId) => {
      if (!conversationId || typeof conversationId !== 'string') return;
      socket.leave(`conversation:${conversationId}`);
    });
  });

  return ioInstance;
};

const getIO = () => ioInstance;

const emitToConversation = (conversationId, event, payload) => {
  if (!ioInstance || !conversationId) return;
  ioInstance.to(`conversation:${conversationId}`).emit(event, payload);
};

const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
};

module.exports = {
  initSocket,
  getIO,
  emitToConversation,
  emitToUser,
};
