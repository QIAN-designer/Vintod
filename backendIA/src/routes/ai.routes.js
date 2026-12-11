const express = require('express');
const router = express.Router();

const aiCtrl = require('../ctrls/ai.ctrl');
const validate = require('../middlewares/validate.middleware');
const {
  askProductSchema,
  summarizeReviewsSchema,
  verificationEmailSchema,
} = require('../schemas/ai.schemas');

// Healthcheck del servicio de IA
router.get('/health', aiCtrl.healthCheck);

// Consulta con Groq sobre un producto en ShopDetails
router.post('/ask', validate({ body: askProductSchema }), aiCtrl.askProductQuestion);

// Agente de IA que resume las valoraciones de un usuario en su Perfil
router.post(
  '/reviews-summary',
  validate({ body: summarizeReviewsSchema }),
  aiCtrl.summarizeReviews
);

// Redacción con IA (Groq) del correo de verificación de registro
router.post(
  '/verification-email',
  validate({ body: verificationEmailSchema }),
  aiCtrl.generateVerificationEmail
);

module.exports = router;
