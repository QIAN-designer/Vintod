const AppError = require('./utils/appError');
const ordersRepo = require('../repos/orders.repo');
const paymentsRepo = require('../repos/payments.repo');
const ordersService = require('./orders.service');
const stripeProvider = require('../providers/stripe.provider');

const isValidObjectId = (value) =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value);

/**
 * Crea o reutiliza un único PaymentIntent de Stripe para un Order en estado PENDING.
 * - Nunca confía en importes enviados por el cliente: usa exclusivamente order.total_price en BD.
 * - Garantiza idempotencia con clave determinista `vintod_order_${order.id}` y manejo de concurrencia.
 */
const createOrReusePaymentIntent = async (orderId, userId) => {
  if (!isValidObjectId(orderId)) {
    throw new AppError('ID de pedido inválido.', 400);
  }

  const order = await ordersRepo.findOrderByIdWithDetails(orderId);
  if (!order) {
    throw new AppError('Pedido no encontrado.', 404);
  }

  if (order.userId !== userId) {
    throw new AppError('No tienes permiso para pagar este pedido.', 403);
  }

  if (!order.items || order.items.length === 0) {
    throw new AppError('El pedido no contiene artículos válidos.', 400);
  }

  // Validar que ninguna prenda pertenezca al propio comprador
  for (const item of order.items) {
    const product = item.variant?.product;
    if (!product || !product.isActive || product.deletedAt) {
      throw new AppError('Una de las prendas del pedido ya no existe o fue retirada.', 409);
    }
    if (product.sellerId === userId) {
      throw new AppError('No puedes comprar tus propias prendas.', 403);
    }
  }

  if (order.status === 'PAID') {
    throw new AppError('Este pedido ya ha sido pagado.', 409);
  }

  if (order.status !== 'PENDING') {
    throw new AppError(
      `No se puede iniciar el pago de un pedido en estado ${order.status}.`,
      400
    );
  }

  // Verificar si ha expirado el plazo de 15 minutos de reserva
  const ageMs = Date.now() - new Date(order.createdAt).getTime();
  if (ageMs > ordersService.RESERVATION_TTL_MS) {
    const cancelled = await ordersRepo.cancelPendingOrderTx(order.id);
    if (cancelled.cancelled && cancelled.stripePaymentIntentId) {
      await stripeProvider.cancelPaymentIntent(cancelled.stripePaymentIntentId);
    }
    throw new AppError(
      'El plazo de 15 minutos para pagar esta reserva ha expirado. Las prendas han vuelto a estar disponibles.',
      409
    );
  }

  // Validar que todas las prendas siguen reservadas para este pedido y no vendidas a otro usuario
  const checkedProducts = new Set();
  for (const item of order.items) {
    const product = item.variant.product;
    if (checkedProducts.has(product.id)) continue;
    checkedProducts.add(product.id);

    if (product.status !== 'reserved') {
      throw new AppError(
        `La prenda "${product.title}" ya no está reservada para este pedido.`,
        409
      );
    }

    const paidElsewhere = await ordersRepo.hasOtherPaidOrderForProduct(product.id, order.id);
    if (paidElsewhere) {
      throw new AppError(
        `La prenda "${product.title}" ya ha sido vendida en otro pedido.`,
        409
      );
    }
  }

  const amountInCents = Math.round(Number(order.total_price) * 100);
  if (!Number.isInteger(amountInCents) || amountInCents <= 0) {
    throw new AppError('El importe del pedido es inválido para procesar el pago.', 400);
  }

  // Regla de único PaymentIntent por pedido
  const existingPayment = await paymentsRepo.findByOrderId(order.id);
  if (existingPayment?.stripePaymentIntentId) {
    const existingIntent = await stripeProvider.retrievePaymentIntent(
      existingPayment.stripePaymentIntentId
    );

    if (existingIntent.status === 'canceled') {
      throw new AppError('La intención de pago de este pedido fue cancelada.', 409);
    }

    return {
      clientSecret: existingIntent.client_secret,
      paymentIntentId: existingIntent.id,
      amount: order.total_price,
      currency: existingPayment.currency || 'eur',
      status: existingIntent.status,
    };
  }

  const idempotencyKey = `vintod_order_${order.id}`;
  const intent = await stripeProvider.createPaymentIntent({
    amountInCents,
    currency: 'eur',
    idempotencyKey,
    metadata: {
      orderId: order.id,
      buyerId: userId,
    },
  });

  try {
    if (existingPayment) {
      await paymentsRepo.updateStripeDetails(order.id, {
        stripePaymentIntentId: intent.id,
        idempotencyKey,
      });
    } else {
      await paymentsRepo.createPayment({
        orderId: order.id,
        userId,
        amount: order.total_price,
        currency: 'eur',
        stripePaymentIntentId: intent.id,
        idempotencyKey,
      });
    }
  } catch (error) {
    // Si dos peticiones /intent simultáneas crearon el registro al mismo tiempo,
    // recuperamos el registro ganador de BD y devolvemos su client_secret sin fallar.
    if (error.code === 'P2002') {
      const winner = await paymentsRepo.findByOrderId(order.id);
      if (winner?.stripePaymentIntentId) {
        const winnerIntent = await stripeProvider.retrievePaymentIntent(
          winner.stripePaymentIntentId
        );
        return {
          clientSecret: winnerIntent.client_secret,
          paymentIntentId: winnerIntent.id,
          amount: order.total_price,
          currency: winner.currency || 'eur',
          status: winnerIntent.status,
        };
      }
    }
    throw error;
  }

  return {
    clientSecret: intent.client_secret,
    paymentIntentId: intent.id,
    amount: order.total_price,
    currency: 'eur',
    status: intent.status,
  };
};

/**
 * Confirma el pago de un pedido verificando directamente con Stripe.
 * Diseñada de forma desacoplada para ser invocada tanto desde el endpoint
 * POST /api/payments/:orderId/confirm (con userId) como desde un futuro
 * webhook payment_intent.succeeded (con userId = null).
 */
const confirmOrderPayment = async (orderId, userId = null) => {
  if (!isValidObjectId(orderId)) {
    throw new AppError('ID de pedido inválido.', 400);
  }

  const order = await ordersRepo.findOrderByIdWithDetails(orderId);
  if (!order) {
    throw new AppError('Pedido no encontrado.', 404);
  }

  if (userId !== null && order.userId !== userId) {
    throw new AppError('No tienes permiso para confirmar el pago de este pedido.', 403);
  }

  const payment = order.payment || (await paymentsRepo.findByOrderId(order.id));

  // Idempotencia temprana: si ya está PAID en pedido y pago, responder 200 inmediatamente
  if (order.status === 'PAID' && payment?.status === 'PAID') {
    return {
      order: ordersService.formatOrder(order),
      payment,
      alreadyPaid: true,
    };
  }

  if (!payment || !payment.stripePaymentIntentId) {
    throw new AppError(
      'No existe una intención de pago asociada a este pedido.',
      400
    );
  }

  if (order.status !== 'PENDING') {
    throw new AppError(
      `El pedido no puede confirmarse porque su estado actual es ${order.status}.`,
      409
    );
  }

  // Verificar directamente con la API de Stripe (nunca confiar en el cliente)
  const intent = await stripeProvider.retrievePaymentIntent(payment.stripePaymentIntentId);

  if (intent.status !== 'succeeded') {
    throw new AppError(
      `El pago aún no ha sido completado en Stripe (estado: ${intent.status}).`,
      400
    );
  }

  const expectedAmountCents = Math.round(Number(order.total_price) * 100);
  if (intent.amount_received !== expectedAmountCents) {
    throw new AppError(
      'El importe cobrado en Stripe no coincide con el total del pedido.',
      400
    );
  }

  if (intent.metadata?.orderId && intent.metadata.orderId !== order.id) {
    throw new AppError(
      'El PaymentIntent de Stripe no corresponde a este pedido.',
      400
    );
  }

  // Delegar la consolidación transaccional en el servicio de pedidos existente
  const result = await ordersService.markOrderAsPaid(order.id, {
    paidAt: new Date(),
  });

  return {
    order: result.order,
    payment: result.payment,
    alreadyPaid: result.alreadyPaid,
  };
};

/**
 * Helper preparado para un futuro webhook POST /api/webhooks/stripe (`payment_intent.succeeded`).
 */
const confirmPaymentByIntentId = async (stripePaymentIntentId) => {
  if (!stripePaymentIntentId) {
    throw new AppError('stripePaymentIntentId es requerido.', 400);
  }

  const payment = await paymentsRepo.findByStripePaymentIntentId(stripePaymentIntentId);
  if (!payment) {
    throw new AppError('No se encontró ningún pago asociado a ese PaymentIntent.', 404);
  }

  return await confirmOrderPayment(payment.orderId, null);
};

module.exports = {
  createOrReusePaymentIntent,
  confirmOrderPayment,
  confirmPaymentByIntentId,
};
