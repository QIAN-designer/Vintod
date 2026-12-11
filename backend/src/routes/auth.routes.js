const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();

const authCtrl = require('../ctrls/auth.ctrl');
const validate = require('../middlewares/validate.middleware');
const { registerSchema, loginSchema } = require('../schemas/auth.schemas');
const { authenticateJWT } = require('../middlewares/auth.middleware');

const createAuthLimiter = (max, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { message, statusCode: 429 },
    },
  });

const loginLimiter = createAuthLimiter(
  15,
  'Demasiados intentos de inicio de sesión. Inténtalo de nuevo en 15 minutos.'
);

const registerLimiter = createAuthLimiter(
  10,
  'Demasiados intentos de registro desde esta IP. Inténtalo de nuevo en 15 minutos.'
);

// Registro atómico con Profile (envía correo de verificación con IA + Resend)
router.post('/register', registerLimiter, validate(registerSchema), authCtrl.register);

// Verificación de correo electrónico (enlace mágico)
router.get('/verify-email', authCtrl.verifyEmail);
router.post('/verify-email', authCtrl.verifyEmail);

// Reenviar correo de verificación
router.post('/resend-verification', registerLimiter, authCtrl.resendVerification);

// Login con email + password (emite access_token y refresh_token en DB + Cookies)
router.post('/login', loginLimiter, validate(loginSchema), authCtrl.login);

// Refresh de tokens: renueva access_token y rota refresh_token validando contra BBDD y Cookie
router.post('/refresh', authCtrl.refresh);

// Sesión actual validada contra BD y JWT
router.get('/me', authenticateJWT, authCtrl.getMe);

// Logout: Revoca tokens en BD (backlist + refresh_tokens) y limpia cookies
router.post('/logout', authCtrl.logout);

// Endpoint explícito para revocar tokens (revoke_token)
router.post('/revoke-token', authenticateJWT, authCtrl.revokeToken);

module.exports = router;
