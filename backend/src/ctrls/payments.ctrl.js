const paymentsService = require('../services/payments.service');

const createOrReuseIntent = async (req, res, next) => {
  try {
    const result = await paymentsService.createOrReusePaymentIntent(
      req.params.orderId,
      req.user.id
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const confirmPayment = async (req, res, next) => {
  try {
    const result = await paymentsService.confirmOrderPayment(
      req.params.orderId,
      req.user.id
    );

    res.status(200).json({
      success: true,
      message: result.alreadyPaid
        ? 'El pago de este pedido ya había sido confirmado anteriormente.'
        : 'Pago confirmado correctamente.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrReuseIntent,
  confirmPayment,
};
