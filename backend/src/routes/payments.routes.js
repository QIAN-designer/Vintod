const express = require('express');
const router = express.Router();

const paymentsCtrl = require('../ctrls/payments.ctrl');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/rbac.middleware');

// Crear o recuperar el PaymentIntent único de Stripe para un pedido PENDING (solo rol USER)
router.post(
  '/:orderId/intent',
  authenticateJWT,
  authorizeRoles('USER'),
  paymentsCtrl.createOrReuseIntent
);

// Confirmar el pago verificando directamente en Stripe y consolidando el pedido (solo rol USER)
router.post(
  '/:orderId/confirm',
  authenticateJWT,
  authorizeRoles('USER'),
  paymentsCtrl.confirmPayment
);

module.exports = router;
