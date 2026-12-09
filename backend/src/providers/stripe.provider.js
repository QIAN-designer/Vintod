const Stripe = require('stripe');
const AppError = require('../services/utils/appError');

let stripeClient = null;
let cachedApiKey = null;

/**
 * Inicializa el SDK de Stripe de forma perezosa (lazy) para no bloquear
 * el arranque del servidor si STRIPE_SECRET_KEY aún no está configurada.
 */
const getStripeClient = () => {
  const apiKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!apiKey) {
    throw new AppError(
      'Stripe no está configurado en el servidor (STRIPE_SECRET_KEY).',
      503
    );
  }

  if (!stripeClient || cachedApiKey !== apiKey) {
    stripeClient = new Stripe(apiKey);
    cachedApiKey = apiKey;
  }

  return stripeClient;
};

const mapStripeError = (error) => {
  if (error instanceof AppError) {
    return error;
  }

  const type = error?.type || '';
  if (type === 'StripeCardError' || type === 'StripeInvalidRequestError') {
    return new AppError(
      error.message || 'Solicitud de pago rechazada por Stripe.',
      400
    );
  }
  if (type === 'StripeRateLimitError') {
    return new AppError(
      'Demasiadas solicitudes a la pasarela de pagos. Inténtalo de nuevo en unos segundos.',
      429
    );
  }
  if (type === 'StripeAuthenticationError') {
    return new AppError(
      'Credenciales de Stripe inválidas en el servidor.',
      503
    );
  }

  return new AppError(
    error?.message || 'Error al comunicarse con la pasarela de pagos Stripe.',
    502
  );
};

const createPaymentIntent = async ({
  amountInCents,
  currency = 'eur',
  idempotencyKey,
  metadata = {},
}) => {
  try {
    const stripe = getStripeClient();
    return await stripe.paymentIntents.create(
      {
        amount: amountInCents,
        currency,
        automatic_payment_methods: { enabled: true },
        metadata,
      },
      { idempotencyKey }
    );
  } catch (error) {
    throw mapStripeError(error);
  }
};

const retrievePaymentIntent = async (paymentIntentId) => {
  try {
    const stripe = getStripeClient();
    return await stripe.paymentIntents.retrieve(paymentIntentId);
  } catch (error) {
    throw mapStripeError(error);
  }
};

const cancelPaymentIntent = async (paymentIntentId) => {
  if (!paymentIntentId) return null;
  try {
    const stripe = getStripeClient();
    return await stripe.paymentIntents.cancel(paymentIntentId);
  } catch (error) {
    // Si ya está cancelado o completado en Stripe, no bloquear la liberación local
    if (error?.code === 'payment_intent_unexpected_state') {
      return null;
    }
    return null;
  }
};

const constructWebhookEvent = (rawBody, signature) => {
  try {
    const stripe = getStripeClient();
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      throw new AppError(
        'Stripe webhook secret no configurado en el servidor (STRIPE_WEBHOOK_SECRET).',
        503
      );
    }
    return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    throw mapStripeError(error);
  }
};

module.exports = {
  createPaymentIntent,
  retrievePaymentIntent,
  cancelPaymentIntent,
  constructWebhookEvent,
};
