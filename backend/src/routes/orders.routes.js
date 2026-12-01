const express = require('express');
const router = express.Router();

const ordersCtrl = require('../ctrls/orders.ctrl');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { idempotencyMiddleware } = require('../middlewares/idempotency.middleware');

// Convierte el carrito actual en Order -> OrderItems -> Bookings (con bloqueo pesimista + idempotencia)
router.post('/from-cart', authenticateJWT, idempotencyMiddleware, ordersCtrl.createOrderFromCart);

module.exports = router;
