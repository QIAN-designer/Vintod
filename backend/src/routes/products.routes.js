const express = require('express');
const router = express.Router();
const productsCtrl = require('../ctrls/products.ctrl');

const validate = require('../middlewares/validate.middleware');
const {
  idParamSchema,
  slugParamSchema,
  productQuerySchema,
  createProductSchema,
  updateProductSchema
} = require('../schemas/products.schemas');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/rbac.middleware');
const { authorizeProductModification } = require('../middlewares/abac.middleware');

// 1. Rutas específicas (DEBEN ir ANTES de las rutas con parámetro dinámico :id)
// Catálogo general activo (con validación de query: search, location, category, host, limit, offset, etc.)
router.get('/', validate({ query: productQuerySchema }), productsCtrl.getProducts);

// Backoffice / Papelera de productos eliminados (solo ADMIN)
router.get(
  '/deleted',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validate({ query: productQuerySchema }),
  productsCtrl.getDeletedProducts
);

// Búsqueda por slug
router.get('/slug/:slug', validate({ params: slugParamSchema }), productsCtrl.getProductBySlug);

// 2. Creación de productos (requiere usuario autenticado)
router.post(
  '/',
  authenticateJWT,
  validate({ body: createProductSchema }),
  productsCtrl.createProduct
);

// 3. Rutas con parámetro dinámico :id
router.get('/:id', validate({ params: idParamSchema }), productsCtrl.getProductById);

// Restaurar producto desde la papelera (solo ADMIN)
router.post(
  '/:id/restore',
  authenticateJWT,
  authorizeRoles('ADMIN'),
  validate({ params: idParamSchema }),
  productsCtrl.restoreProduct
);

// Edición de productos (propietario o ADMIN via ABAC)
router.put(
  '/:id',
  authenticateJWT,
  authorizeProductModification,
  validate({ params: idParamSchema, body: updateProductSchema }),
  productsCtrl.updateProduct
);

router.patch(
  '/:id',
  authenticateJWT,
  authorizeProductModification,
  validate({ params: idParamSchema, body: updateProductSchema }),
  productsCtrl.patchProduct
);

// Activar / Desactivar producto (propietario o ADMIN via ABAC)
router.patch(
  '/:id/activate',
  authenticateJWT,
  authorizeProductModification,
  validate({ params: idParamSchema }),
  productsCtrl.activateProduct
);

router.patch(
  '/:id/deactivate',
  authenticateJWT,
  authorizeProductModification,
  validate({ params: idParamSchema }),
  productsCtrl.deactivateProduct
);

// Eliminación (Soft Delete - propietario o ADMIN via ABAC)
router.delete(
  '/:id',
  authenticateJWT,
  authorizeProductModification,
  validate({ params: idParamSchema }),
  productsCtrl.softDeleteProduct
);

module.exports = router;
