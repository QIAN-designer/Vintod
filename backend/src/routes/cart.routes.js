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

// Todas las operaciones del carrito requieren autenticación
router.use(authenticateJWT);

// Obtener el carrito del usuario autenticado (con items, total_price y total_items)
router.get('/', cartCtrl.getMyCart);

// Añadir una variante al carrito
router.post('/items', validate({ body: addCartItemSchema }), cartCtrl.addItem);

// Actualizar cantidad de una variante en el carrito
router.patch(
  '/items/:variantId',
  validate({ params: variantIdParamSchema, body: updateCartItemSchema }),
  cartCtrl.updateItemQuantity
);

// Eliminar una variante del carrito
router.delete(
  '/items/:variantId',
  validate({ params: variantIdParamSchema }),
  cartCtrl.removeItem
);

// Vaciar todo el carrito
router.delete('/', cartCtrl.clearCart);

module.exports = router;
