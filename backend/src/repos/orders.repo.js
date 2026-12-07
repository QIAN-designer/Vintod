const { prisma } = require('../config/db');
const AppError = require('../services/utils/appError');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runTransactionWithRetry = async (fn, maxRetries = 4) => {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await prisma.$transaction(fn);
    } catch (error) {
      const isWriteConflict =
        error?.code === 'P2034' ||
        (typeof error?.message === 'string' &&
          error.message.toLowerCase().includes('write conflict'));

      if (isWriteConflict && attempt < maxRetries) {
        await sleep(25 + Math.floor(Math.random() * 45));
        continue;
      }
      throw error;
    }
  }
};

const bookingInclude = {
  user: {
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
  order: {
    select: {
      id: true,
      total_price: true,
      total_items: true,
      status: true,
      createdAt: true,
      payment: {
        select: {
          id: true,
          status: true,
          paidAt: true,
        },
      },
    },
  },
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
                },
              },
            },
          },
        },
      },
    },
  },
};

const orderDetailsInclude = {
  items: {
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
  bookings: true,
  payment: true,
};

const createOrderAndBookingsFromCart = async ({ userId, cartId, cartItems }) => {
  const total_items = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const total_price = Number(
    cartItems.reduce((sum, i) => sum + i.quantity * i.price, 0).toFixed(2)
  );

  return await runTransactionWithRetry(async (tx) => {
    const variantIds = cartItems.map((i) => i.id_variant);
    const variants = await tx.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: { product: true },
    });
    const variantMap = new Map(variants.map((v) => [v.id, v]));

    const productIdsToReserve = new Set();

    for (const item of cartItems) {
      const variant = variantMap.get(item.id_variant);
      const product = variant?.product;

      if (!variant || !variant.isActive || !product || !product.isActive || product.deletedAt) {
        throw new AppError('Una de las prendas de tu carrito ya no está disponible.', 409);
      }

      if (product.sellerId === userId) {
        throw new AppError('No puedes comprar tus propias prendas.', 403);
      }

      if (variant.stock < item.quantity) {
        throw new AppError(
          `Stock insuficiente para "${product.title}" (disponible: ${variant.stock}).`,
          409
        );
      }

      productIdsToReserve.add(product.id);
    }

    // Reservar atómicamente cada prenda única (available -> reserved)
    for (const productId of productIdsToReserve) {
      const reserved = await tx.product.updateMany({
        where: {
          id: productId,
          status: 'available',
          isActive: true,
          OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
        },
        data: { status: 'reserved' },
      });

      if (reserved.count !== 1) {
        throw new AppError(
          'Una de las prendas de tu carrito ya ha sido reservada o vendida a otro comprador.',
          409
        );
      }
    }

    const order = await tx.order.create({
      data: {
        userId,
        total_price,
        total_items,
        status: 'PENDING',
      },
    });

    const createdItems = [];
    const createdBookings = [];

    for (const item of cartItems) {
      const subtotal = Number((item.quantity * item.price).toFixed(2));
      const orderItem = await tx.orderItem.create({
        data: {
          orderId: order.id,
          variantId: item.id_variant,
          quantity: item.quantity,
          price: item.price,
          subtotal,
        },
      });
      createdItems.push(orderItem);

      const booking = await tx.booking.create({
        data: {
          userId,
          orderId: order.id,
          variantId: item.id_variant,
          quantity: item.quantity,
          price: item.price,
          status: 'PENDING',
        },
        include: bookingInclude,
      });
      createdBookings.push(booking);
    }

    // Vaciar carrito atómicamente dentro de la misma transacción
    await tx.cartItem.deleteMany({ where: { id_cart: cartId } });
    await tx.cart.update({
      where: { id: cartId },
      data: {
        total_items: 0,
        total_price: 0,
      },
    });

    return {
      order,
      items: createdItems,
      bookings: createdBookings,
    };
  });
};

const findOrderByIdWithDetails = async (orderId) => {
  return await prisma.order.findUnique({
    where: { id: orderId },
    include: orderDetailsInclude,
  });
};

const hasOtherPaidOrderForProduct = async (productId, excludeOrderId) => {
  const count = await prisma.orderItem.count({
    where: {
      orderId: { not: excludeOrderId },
      variant: { productId },
      order: { status: 'PAID' },
    },
  });
  return count > 0;
};

/**
 * Transacción atómica única para confirmar el pago de un pedido PENDING:
 * - Bloqueo condicional where { id: orderId, status: 'PENDING' }
 * - Actualiza Order -> 'PAID'
 * - Actualiza Product -> 'sold' (condicional desde 'reserved') y decrementa stock
 * - Actualiza Payment -> 'PAID'
 * - Actualiza Bookings -> 'CONFIRMED'
 */
const markOrderAsPaidTx = async (orderId, { paidAt } = {}) => {
  return await runTransactionWithRetry(async (tx) => {
    const orderUpdate = await tx.order.updateMany({
      where: { id: orderId, status: 'PENDING' },
      data: { status: 'PAID' },
    });

    if (orderUpdate.count === 0) {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: orderDetailsInclude,
      });

      if (existing && existing.status === 'PAID' && existing.payment?.status === 'PAID') {
        return {
          alreadyPaid: true,
          order: existing,
          payment: existing.payment,
        };
      }

      throw new AppError(
        'El pedido no está en estado PENDING y no puede confirmarse.',
        409
      );
    }

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: orderDetailsInclude,
    });

    if (!order || !order.items || order.items.length === 0) {
      throw new AppError('El pedido no contiene artículos válidos.', 409);
    }

    const productIds = new Set();
    for (const item of order.items) {
      if (item.variant?.productId) {
        productIds.add(item.variant.productId);
      }

      const variantUpdate = await tx.productVariant.updateMany({
        where: {
          id: item.variantId,
          stock: { gte: item.quantity },
        },
        data: {
          stock: { decrement: item.quantity },
        },
      });

      if (variantUpdate.count !== 1) {
        throw new AppError(
          'Stock insuficiente para confirmar la venta de la prenda.',
          409
        );
      }
    }

    for (const productId of productIds) {
      const prodUpdate = await tx.product.updateMany({
        where: {
          id: productId,
          status: 'reserved',
        },
        data: { status: 'sold' },
      });

      if (prodUpdate.count !== 1) {
        throw new AppError(
          'Conflicto de disponibilidad: una prenda del pedido ya no está reservada o fue vendida.',
          409
        );
      }
    }

    const payment = await tx.payment.update({
      where: { orderId },
      data: {
        status: 'PAID',
        paidAt: paidAt || new Date(),
      },
    });

    await tx.booking.updateMany({
      where: { orderId, status: 'PENDING' },
      data: { status: 'CONFIRMED' },
    });

    const updatedOrder = await tx.order.findUnique({
      where: { id: orderId },
      include: orderDetailsInclude,
    });

    return {
      alreadyPaid: false,
      order: updatedOrder,
      payment,
    };
  });
};

const findBookingsByUserId = async (userId) => {
  return await prisma.booking.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: bookingInclude,
  });
};

const findAllBookings = async () => {
  return await prisma.booking.findMany({
    orderBy: { createdAt: 'desc' },
    include: bookingInclude,
  });
};

module.exports = {
  createOrderAndBookingsFromCart,
  findOrderByIdWithDetails,
  hasOtherPaidOrderForProduct,
  markOrderAsPaidTx,
  findBookingsByUserId,
  findAllBookings,
};
