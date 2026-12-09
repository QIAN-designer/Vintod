const stripeProvider = require('../providers/stripe.provider');
const paymentsService = require('../services/payments.service');
const paymentsRepo = require('../repos/payments.repo');
const ordersRepo = require('../repos/orders.repo');

const handleStripeWebhook = async (req, res) => {
  const signature = req.headers['stripe-signature'];
  if (!signature) {
    return res.status(400).json({
      success: false,
      message: 'Cabecera Stripe-Signature ausente.',
    });
  }

  let event;
  try {
    event = stripeProvider.constructWebhookEvent(req.body, signature);
  } catch (error) {
    const status = error.statusCode === 503 ? 503 : 400;
    console.error('[Stripe Webhook] Firma inválida o error de verificación:', error.message);
    return res.status(status).json({
      success: false,
      message: status === 503 ? 'Servicio de webhooks no configurado.' : 'Firma de webhook inválida.',
    });
  }

  try {
    const paymentIntent = event.data?.object;
    const intentId = paymentIntent?.id;

    switch (event.type) {
      case 'payment_intent.succeeded': {
        if (intentId) {
          try {
            await paymentsService.confirmPaymentByIntentId(intentId);
          } catch (err) {
            // Errores no recuperables (400/404/409): responder 200 para evitar reintentos infinitos.
            if ([400, 404, 409].includes(err.statusCode)) {
              console.warn(`[Stripe Webhook] Evento no recuperable para ${intentId} (${err.statusCode}): ${err.message}`);
            } else {
              // Error transitorio (BD/red): devolver 500 para que Stripe reintente automáticamente.
              console.error(`[Stripe Webhook] Error transitorio confirmando pago ${intentId}:`, err.message);
              return res.status(500).json({ received: false });
            }
          }
        }
        break;
      }

      case 'payment_intent.canceled': {
        if (intentId) {
          const payment = await paymentsRepo.findByStripePaymentIntentId(intentId);
          if (payment?.orderId) {
            const order = await ordersRepo.findOrderByIdWithDetails(payment.orderId);
            if (order && order.status === 'PENDING') {
              await ordersRepo.cancelPendingOrderTx(order.id);
            }
          }
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        // No cancelamos el Order aquí para permitir al usuario reintentar con otra tarjeta
        // dentro del plazo de reserva de 15 minutos.
        if (intentId) {
          console.warn(
            `[Stripe Webhook] Intento de pago fallido para PaymentIntent ${intentId}: ${paymentIntent?.last_payment_error?.message || 'sin detalle'}`
          );
        }
        break;
      }

      default:
        break;
    }
  } catch (error) {
    console.error(`[Stripe Webhook] Error transitorio procesando evento ${event.type}:`, error.message);
    return res.status(500).json({ received: false });
  }

  return res.status(200).json({ received: true });
};

module.exports = {
  handleStripeWebhook,
};
