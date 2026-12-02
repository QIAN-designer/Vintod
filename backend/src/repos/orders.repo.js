const { prisma } = require('../config/db');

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

const createOrderAndBookingsFromCart = async ({ userId, cartId, cartItems }) => {
  const total_items = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const total_price = Number(
    cartItems.reduce((sum, i) => sum + i.quantity * i.price, 0).toFixed(2)
  );

  return await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        userId,
        total_price,
        total_items,
        status: 'CONFIRMED',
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
          status: 'CONFIRMED',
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
  findBookingsByUserId,
  findAllBookings,
};
