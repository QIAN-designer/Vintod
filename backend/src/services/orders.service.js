const AppError = require('./utils/appError');
const cartRepo = require('../repos/cart.repo');
const ordersRepo = require('../repos/orders.repo');

const formatBooking = (b) => {
  const variant = b.variant;
  const product = variant?.product;
  const coverImg =
    variant?.images?.find((img) => img.isCover)?.url ||
    variant?.images?.[0]?.url ||
    null;

  return {
    id: b.id,
    orderId: b.orderId,
    userId: b.userId,
    variantId: b.variantId,
    quantity: b.quantity,
    price: b.price,
    status: b.status,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    buyer: {
      id: b.user?.id || b.userId,
      email: b.user?.email || '',
      username: b.user?.profile?.username || b.user?.email?.split('@')[0] || 'usuario',
      avatarUrl: b.user?.profile?.avatarUrl || null,
      city: b.user?.profile?.city || null,
    },
    order: b.order || null,
    product: product
      ? {
          id: product.id,
          title: product.title,
          slug: product.slug,
          brand: product.brand?.name || 'Vintage',
          category: product.category?.name || '',
          size: variant?.size || '',
          condition: variant?.condition || '',
          image: coverImg,
          seller: {
            id: product.seller?.id || product.sellerId,
            username:
              product.seller?.profile?.username ||
              product.seller?.email?.split('@')[0] ||
              'vendedor',
          },
        }
      : null,
  };
};

/**
 * Convierte directamente el carrito del usuario en Order -> OrderItems -> Bookings
 * bajo bloqueo pesimista (sin checkout ni pasarela de pago en esta fase).
 */
const createOrderFromCart = async (userId) => {
  return await cartRepo.withCartLock(userId, async (cart) => {
    const freshCart = await cartRepo.findCartById(cart.id);
    if (!freshCart || !freshCart.items || freshCart.items.length === 0) {
      throw new AppError('Tu carrito está vacío. Añade al menos un artículo antes de confirmar.', 400);
    }

    const result = await ordersRepo.createOrderAndBookingsFromCart({
      userId,
      cartId: freshCart.id,
      cartItems: freshCart.items,
    });

    return {
      order: result.order,
      items: result.items,
      bookings: result.bookings.map(formatBooking),
    };
  });
};

const getMyBookings = async (userId) => {
  const bookings = await ordersRepo.findBookingsByUserId(userId);
  return bookings.map(formatBooking);
};

const getAllBookings = async () => {
  const bookings = await ordersRepo.findAllBookings();
  return bookings.map(formatBooking);
};

module.exports = {
  createOrderFromCart,
  getMyBookings,
  getAllBookings,
};
