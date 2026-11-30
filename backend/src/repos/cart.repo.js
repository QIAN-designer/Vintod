const crypto = require('crypto');
const { prisma } = require('../config/db');
const AppError = require('../services/utils/appError');

const LOCK_TTL_MS = 10_000;
const LOCK_RETRY_DELAY_MS = 80;
const LOCK_MAX_RETRIES = 15;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const cartInclude = {
  items: {
    orderBy: { createdAt: 'desc' },
    include: {
      variant: {
        include: {
          images: {
            orderBy: { sortOrder: 'asc' },
          },
          product: {
            include: {
              brand: true,
              category: true,
              seller: {
                select: {
                  id: true,
                  email: true,
                  profile: {
                    select: {
                      username: true,
                      avatarUrl: true,
                      city: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

const findOrCreateCartByUserId = async (userId) => {
  let cart = await prisma.cart.findUnique({
    where: { id_user: userId },
    include: cartInclude,
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        id_user: userId,
        total_price: 0,
        total_items: 0,
      },
      include: cartInclude,
    });
  }

  return cart;
};

const findCartById = async (cartId) => {
  return await prisma.cart.findUnique({
    where: { id: cartId },
    include: cartInclude,
  });
};

const findVariantWithProduct = async (variantId) => {
  return await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: {
      product: true,
    },
  });
};

const findCartItem = async (cartId, variantId) => {
  return await prisma.cartItem.findUnique({
    where: {
      id_cart_id_variant: {
        id_cart: cartId,
        id_variant: variantId,
      },
    },
  });
};

const createCartItem = async ({ id_cart, id_variant, quantity, price }) => {
  return await prisma.cartItem.create({
    data: {
      id_cart,
      id_variant,
      quantity,
      price,
    },
  });
};

const updateCartItem = async (cartId, variantId, { quantity, price }) => {
  return await prisma.cartItem.update({
    where: {
      id_cart_id_variant: {
        id_cart: cartId,
        id_variant: variantId,
      },
    },
    data: {
      quantity,
      price,
    },
  });
};

const deleteCartItem = async (cartId, variantId) => {
  return await prisma.cartItem.deleteMany({
    where: {
      id_cart: cartId,
      id_variant: variantId,
    },
  });
};

const clearCartItems = async (cartId) => {
  return await prisma.cartItem.deleteMany({
    where: { id_cart: cartId },
  });
};

const recalculateCartTotals = async (cartId) => {
  const items = await prisma.cartItem.findMany({
    where: { id_cart: cartId },
    select: { quantity: true, price: true },
  });

  const total_items = items.reduce((sum, item) => sum + item.quantity, 0);
  const total_price = Number(
    items.reduce((sum, item) => sum + item.quantity * item.price, 0).toFixed(2)
  );

  return await prisma.cart.update({
    where: { id: cartId },
    data: {
      total_items,
      total_price,
    },
    include: cartInclude,
  });
};

/**
 * Adquiere un bloqueo pesimista atómico sobre el documento Cart en MongoDB.
 * Solo una operación concurrente puede obtener el lock; el resto espera con backoff o recibe 423 Locked.
 */
const acquireCartLock = async (cartId, lockToken, ttlMs = LOCK_TTL_MS) => {
  for (let attempt = 0; attempt <= LOCK_MAX_RETRIES; attempt++) {
    const now = new Date();
    const lockedUntil = new Date(now.getTime() + ttlMs);

    const result = await prisma.cart.updateMany({
      where: {
        id: cartId,
        OR: [
          { lockedUntil: null },
          { lockedUntil: { isSet: false } },
          { lockedUntil: { lt: now } },
        ],
      },
      data: {
        lockedBy: lockToken,
        lockedUntil,
      },
    });

    if (result.count === 1) {
      return true;
    }

    if (attempt < LOCK_MAX_RETRIES) {
      await sleep(LOCK_RETRY_DELAY_MS);
    }
  }

  throw new AppError(
    'El carrito está bloqueado por otra operación concurrente. Inténtalo de nuevo en un instante.',
    423
  );
};

/**
 * Libera el bloqueo pesimista únicamente si pertenece al lockToken actual.
 */
const releaseCartLock = async (cartId, lockToken) => {
  await prisma.cart.updateMany({
    where: {
      id: cartId,
      lockedBy: lockToken,
    },
    data: {
      lockedBy: null,
      lockedUntil: null,
    },
  });
};

/**
 * Ejecuta una operación crítica sobre el carrito bajo bloqueo pesimista + liberación garantizada.
 */
const withCartLock = async (userId, operation) => {
  const cart = await findOrCreateCartByUserId(userId);
  const lockToken = crypto.randomUUID();

  await acquireCartLock(cart.id, lockToken);
  try {
    return await operation(cart);
  } finally {
    await releaseCartLock(cart.id, lockToken);
  }
};

module.exports = {
  findOrCreateCartByUserId,
  findCartById,
  findVariantWithProduct,
  findCartItem,
  createCartItem,
  updateCartItem,
  deleteCartItem,
  clearCartItems,
  recalculateCartTotals,
  acquireCartLock,
  releaseCartLock,
  withCartLock,
};
