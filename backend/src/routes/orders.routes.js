const express = require('express');
const router = express.Router();

const ordersCtrl = require('../ctrls/orders.ctrl');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { idempotencyMiddleware } = require('../middlewares/idempotency.middleware');

// Convierte el carrito actual en Order (PENDING) -> OrderItems -> Bookings (con bloqueo pesimista + idempotencia)
router.post(
  '/',
  authenticateJWT,
  authorizeRoles('USER'),
  idempotencyMiddleware,
  ordersCtrl.createOrderFromCart
);

router.post(
  '/from-cart',
  authenticateJWT,
  authorizeRoles('USER'),
  idempotencyMiddleware,
  ordersCtrl.createOrderFromCart
);

// Orquestador de checkout: crea Order PENDING desde carrito y genera PaymentIntent único de Stripe
router.post(
  '/checkout',
  authenticateJWT,
  authorizeRoles('USER'),
  idempotencyMiddleware,
  ordersCtrl.checkout
);

// Detalle de un pedido perteneciente al comprador autenticado
router.get('/:orderId', authenticateJWT, authorizeRoles('USER'), ordersCtrl.getOrderById);

// Cancelar un pedido PENDING antes de pagar y devolver sus prendas a available
router.post('/:orderId/cancel', authenticateJWT, authorizeRoles('USER'), ordersCtrl.cancelOrder);

module.exports = router;
