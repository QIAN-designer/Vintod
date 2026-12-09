const AppError = require("./utils/appError");
const cartRepo = require("../repos/cart.repo");
const ordersRepo = require("../repos/orders.repo");
const stripeProvider = require("../providers/stripe.provider");

const RESERVATION_TTL_MS = 15 * 60 * 1000; // 15 minutos de reserva para completar el pago

const isValidObjectId = value => typeof value === "string" && /^[a-fA-F0-9]{24}$/.test(value);

const formatOrder = order => {
    if (!order) return null;

    const items = (order.items || []).map(item => {
        const variant = item.variant;
        const product = variant?.product;
        const coverImg = variant?.images?.find(img => img.isCover)?.url || variant?.images?.[0]?.url || null;

        return {
            id: item.id,
            orderId: item.orderId,
            variantId: item.variantId,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.subtotal,
            variant: variant
                ? {
                      id: variant.id,
                      size: variant.size,
                      color: variant.color,
                      condition: variant.condition,
                      image: coverImg,
                  }
                : null,
            product: product
                ? {
                      id: product.id,
                      title: product.title,
                      slug: product.slug,
                      status: product.status,
                      brand: product.brand?.name || "Vintage",
                      category: product.category?.name || "",
                      sellerId: product.sellerId,
                      seller: {
                          id: product.seller?.id || product.sellerId,
                          username:
                              product.seller?.profile?.username || product.seller?.email?.split("@")[0] || "vendedor",
                      },
                  }
                : null,
        };
    });

    return {
        id: order.id,
        userId: order.userId,
        total_price: order.total_price,
        total_items: order.total_items,
        status: order.status,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        items,
        payment: order.payment
            ? {
                  id: order.payment.id,
                  status: order.payment.status,
                  amount: order.payment.amount,
                  currency: order.payment.currency,
                  paidAt: order.payment.paidAt,
              }
            : null,
        expiresAt: order.createdAt
            ? new Date(new Date(order.createdAt).getTime() + RESERVATION_TTL_MS).toISOString()
            : null,
    };
};

const formatBooking = b => {
    const variant = b.variant;
    const product = variant?.product;
    const coverImg = variant?.images?.find(img => img.isCover)?.url || variant?.images?.[0]?.url || null;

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
            email: b.user?.email || "",
            username: b.user?.profile?.username || b.user?.email?.split("@")[0] || "usuario",
            avatarUrl: b.user?.profile?.avatarUrl || null,
            city: b.user?.profile?.city || null,
        },
        order: b.order || null,
        product: product
            ? {
                  id: product.id,
                  title: product.title,
                  slug: product.slug,
                  brand: product.brand?.name || "Vintage",
                  category: product.category?.name || "",
                  size: variant?.size || "",
                  condition: variant?.condition || "",
                  image: coverImg,
                  seller: {
                      id: product.seller?.id || product.sellerId,
                      username: product.seller?.profile?.username || product.seller?.email?.split("@")[0] || "vendedor",
                  },
              }
            : null,
    };
};

/**
 * Convierte el carrito del usuario en Order (PENDING) -> OrderItems -> Bookings
 * bajo bloqueo pesimista reservando las prendas atómicamente.
 */
const createOrderFromCart = async userId => {
    // Liberar reservas expiradas (>15 min) antes de validar disponibilidad
    await releaseExpiredReservations();

    return await cartRepo.withCartLock(userId, async cart => {
        const freshCart = await cartRepo.findCartById(cart.id);
        if (!freshCart || !freshCart.items || freshCart.items.length === 0) {
            throw new AppError("Tu carrito está vacío. Añade al menos un artículo antes de confirmar.", 400);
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

const checkout = async userId => {
    const created = await createOrderFromCart(userId);

    // Lazy require para evitar dependencia circular CommonJS con payments.service.js
    const paymentsService = require("./payments.service");
    const paymentIntent = await paymentsService.createOrReusePaymentIntent(created.order.id, userId);

    const detailedOrder = await ordersRepo.findOrderByIdWithDetails(created.order.id);

    return {
        order: formatOrder(detailedOrder) || created.order,
        items: created.items,
        bookings: created.bookings,
        clientSecret: paymentIntent.clientSecret,
        paymentIntent,
    };
};

const getOrderByIdForBuyer = async (orderId, userId) => {
    if (!isValidObjectId(orderId)) {
        throw new AppError("ID de pedido inválido.", 400);
    }

    const order = await ordersRepo.findOrderByIdWithDetails(orderId);
    if (!order) {
        throw new AppError("Pedido no encontrado.", 404);
    }

    if (order.userId !== userId) {
        throw new AppError("No tienes permiso para acceder a este pedido.", 403);
    }

    return formatOrder(order);
};

const markOrderAsPaid = async (orderId, options = {}) => {
    const result = await ordersRepo.markOrderAsPaidTx(orderId, options);

    if (!result.alreadyPaid && result.order?.items?.length) {
        const notificationsService = require("./notifications.service");
        const itemsBySeller = new Map();

        for (const item of result.order.items) {
            const product = item.variant?.product;
            const sellerId = product?.sellerId;
            if (!sellerId) continue;
            if (!itemsBySeller.has(sellerId)) {
                itemsBySeller.set(sellerId, []);
            }
            itemsBySeller.get(sellerId).push(product.title || "tu prenda");
        }

        for (const [sellerId, titles] of itemsBySeller.entries()) {
            const summary =
                titles.length === 1
                    ? `"${titles[0]}"`
                    : `"${titles[0]}" y ${titles.length - 1} prenda(s) más`;
            await notificationsService.notifySafe({
                userId: sellerId,
                type: "ORDER_PAID",
                title: "¡Has realizado una venta!",
                message: `Se ha confirmado el pago de ${summary}.`,
                link: "/profile?tab=listings",
            });
        }
    }

    return {
        alreadyPaid: result.alreadyPaid,
        order: formatOrder(result.order),
        payment: result.payment,
    };
};

const cancelOrderForBuyer = async (orderId, userId) => {
    if (!isValidObjectId(orderId)) {
        throw new AppError("ID de pedido inválido.", 400);
    }

    const order = await ordersRepo.findOrderByIdWithDetails(orderId);
    if (!order) {
        throw new AppError("Pedido no encontrado.", 404);
    }

    if (order.userId !== userId) {
        throw new AppError("No tienes permiso para cancelar este pedido.", 403);
    }

    if (order.status === "PAID") {
        throw new AppError("No se puede cancelar un pedido que ya ha sido pagado.", 409);
    }

    const result = await ordersRepo.cancelPendingOrderTx(orderId);
    if (result.cancelled && result.stripePaymentIntentId) {
        await stripeProvider.cancelPaymentIntent(result.stripePaymentIntentId);
    }

    return {
        cancelled: result.cancelled,
        order: formatOrder(result.order),
    };
};

const releaseExpiredReservations = async () => {
    const cutoff = new Date(Date.now() - RESERVATION_TTL_MS);
    const expired = await ordersRepo.findExpiredPendingOrders(cutoff);
    let releasedCount = 0;

    for (const { id } of expired) {
        try {
            const result = await ordersRepo.cancelPendingOrderTx(id);
            if (result.cancelled) {
                releasedCount += 1;
                if (result.stripePaymentIntentId) {
                    await stripeProvider.cancelPaymentIntent(result.stripePaymentIntentId);
                }
            }
        } catch (err) {
            console.error(`[Orders] Error liberando reserva expirada ${id}:`, err.message);
        }
    }

    return releasedCount;
};

const getMyBookings = async userId => {
    const bookings = await ordersRepo.findBookingsByUserId(userId);
    return bookings.map(formatBooking);
};

const getAllBookings = async () => {
    const bookings = await ordersRepo.findAllBookings();
    return bookings.map(formatBooking);
};

module.exports = {
    RESERVATION_TTL_MS,
    createOrderFromCart,
    checkout,
    getOrderByIdForBuyer,
    markOrderAsPaid,
    cancelOrderForBuyer,
    releaseExpiredReservations,
    formatOrder,
    getMyBookings,
    getAllBookings,
};
