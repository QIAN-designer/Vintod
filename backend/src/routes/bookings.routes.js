const express = require('express');
const router = express.Router();

const ordersCtrl = require('../ctrls/orders.ctrl');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/rbac.middleware');

// Reservas realizadas por el usuario autenticado
router.get('/me', authenticateJWT, ordersCtrl.getMyBookings);

// Todas las reservas de la plataforma (solo ADMIN)
router.get('/', authenticateJWT, authorizeRoles('ADMIN'), ordersCtrl.getAllBookings);

module.exports = router;
