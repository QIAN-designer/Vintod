const crypto = require('crypto');
const { prisma } = require('../config/db');
const AppError = require('../services/utils/appError');

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

const buildRequestHash = (req) => {
  const payload = JSON.stringify({
    method: req.method,
    path: req.baseUrl + req.path,
    body: req.body || {},
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
};

/**
 * Middleware de idempotencia respaldado por la colección DB_idempotency_keys.
 * Si el cliente envía la cabecera `Idempotency-Key`:
 * - Primera petición: registra la clave como IN_PROGRESS y guarda la respuesta al completarse.
 * - Reintento con misma clave y mismo body: devuelve la respuesta almacenada sin re-ejecutar la operación.
 * - Reintento con misma clave y distinto body o mientras sigue en curso: devuelve 409 Conflict.
 */
const idempotencyMiddleware = async (req, res, next) => {
  const rawKey = req.headers['idempotency-key'];
  if (!rawKey || typeof rawKey !== 'string' || !rawKey.trim()) {
    return next();
  }

  const userId = req.user?.id;
  if (!userId) {
    return next(new AppError('Autenticación requerida para operaciones idempotentes.', 401));
  }

  const scopedKey = `${userId}:${rawKey.trim()}`;
  const requestHash = buildRequestHash(req);
  const expiresAt = new Date(Date.now() + IDEMPOTENCY_TTL_MS);

  try {
    // Limpiar claves expiradas de forma ligera
    await prisma.idempotencyKey.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });

    await prisma.idempotencyKey.create({
      data: {
        key: scopedKey,
        userId,
        method: req.method,
        path: req.baseUrl + req.path,
        requestHash,
        status: 'IN_PROGRESS',
        expiresAt,
      },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      const existing = await prisma.idempotencyKey.findUnique({
        where: { key: scopedKey },
      });

      if (!existing) {
        return next(new AppError('Conflicto de idempotencia. Inténtalo de nuevo.', 409));
      }

      if (existing.requestHash !== requestHash) {
        return next(
          new AppError(
            'La Idempotency-Key ya fue utilizada con una petición diferente.',
            409
          )
        );
      }

      if (existing.status === 'IN_PROGRESS') {
        return next(
          new AppError(
            'Ya existe una petición en curso con esta Idempotency-Key.',
            409
          )
        );
      }

      res.setHeader('X-Idempotent-Replayed', 'true');
      return res.status(existing.statusCode || 200).json(existing.responseBody);
    }

    return next(error);
  }

  // Interceptar res.json para persistir la respuesta final en DB_idempotency_keys
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const statusCode = res.statusCode || 200;

    if (statusCode >= 500) {
      // Si hubo error interno del servidor, eliminar clave para permitir reintento
      prisma.idempotencyKey
        .deleteMany({ where: { key: scopedKey } })
        .catch(() => {});
    } else {
      prisma.idempotencyKey
        .updateMany({
          where: { key: scopedKey },
          data: {
            status: 'COMPLETED',
            statusCode,
            responseBody: body,
          },
        })
        .catch(() => {});
    }

    return originalJson(body);
  };

  return next();
};

module.exports = {
  idempotencyMiddleware,
};
