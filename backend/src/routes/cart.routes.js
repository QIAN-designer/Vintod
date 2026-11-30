const express = require('express');
const router = express.Router();

const cartCtrl = require('../ctrls/cart.ctrl');
const validate = require('../middlewares/validate.middleware');
const {
  variantIdParamSchema,
  addCartItemSchema,
  updateCartItemSchema,
} = require('../schemas/cart.schemas');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { idempotencyMiddleware } = require('../middlewares/idempotency.middleware');

// Todas las operaciones del carrito requieren autenticación
router.use(authenticateJWT);

// Obtener el carrito del usuario autenticado (con items, total_price y total_items)
router.get('/', cartCtrl.getMyCart);

// Añadir una variante al carrito (con bloqueo pesimista + idempotencia)
router.post(
  '/items',
  validate({ body: addCartItemSchema }),
  idempotencyMiddleware,
  cartCtrl.addItem
);

// Actualizar cantidad de una variante en el carrito (con bloqueo pesimista + idempotencia)
router.patch(
  '/items/:variantId',
  validate({ params: variantIdParamSchema, body: updateCartItemSchema }),
  idempotencyMiddleware,
  cartCtrl.updateItemQuantity
);

// Eliminar una variante del carrito (con bloqueo pesimista + idempotencia)
router.delete(
  '/items/:variantId',
  validate({ params: variantIdParamSchema }),
  idempotencyMiddleware,
  cartCtrl.removeItem
);

// Vaciar todo el carrito (con bloqueo pesimista + idempotencia)
router.delete('/', idempotencyMiddleware, cartCtrl.clearCart);

module.exports = router;
