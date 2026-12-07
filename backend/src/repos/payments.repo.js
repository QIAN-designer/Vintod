const { prisma } = require('../config/db');

const findByOrderId = async (orderId) => {
  return await prisma.payment.findUnique({
    where: { orderId },
  });
};

const findByStripePaymentIntentId = async (stripePaymentIntentId) => {
  return await prisma.payment.findUnique({
    where: { stripePaymentIntentId },
  });
};

const createPayment = async ({
  orderId,
  userId,
  amount,
  currency = 'eur',
  stripePaymentIntentId,
  idempotencyKey,
}) => {
  return await prisma.payment.create({
    data: {
      orderId,
      userId,
      amount,
      currency,
      provider: 'STRIPE',
      status: 'PENDING',
      stripePaymentIntentId,
      idempotencyKey,
    },
  });
};

const updateStripeDetails = async (orderId, { stripePaymentIntentId, idempotencyKey }) => {
  return await prisma.payment.update({
    where: { orderId },
    data: {
      stripePaymentIntentId,
      idempotencyKey,
    },
  });
};

module.exports = {
  findByOrderId,
  findByStripePaymentIntentId,
  createPayment,
  updateStripeDetails,
};
