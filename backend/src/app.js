const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const fs = require('fs');
const path = require('path');

const authRouter = require('./routes/auth.routes');
const usersRouter = require('./routes/users.routes');
const profilesRouter = require('./routes/profiles.routes');
const productsRouter = require('./routes/products.routes');
const categoriesRouter = require('./routes/categories.routes');
const brandsRouter = require('./routes/brands.routes');
const likesRouter = require('./routes/likes.routes');
const reviewsRouter = require('./routes/reviews.routes');
const cartRouter = require('./routes/cart.routes');
const ordersRouter = require('./routes/orders.routes');
const paymentsRouter = require('./routes/payments.routes');
const bookingsRouter = require('./routes/bookings.routes');
const conversationsRouter = require('./routes/conversations.routes');
const notificationsRouter = require('./routes/notifications.routes');
const stripeWebhookCtrl = require('./ctrls/webhooks.ctrl');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// Middlewares de seguridad
app.use(helmet());

// Middlewares de logging
if (process.env.NODE_ENV === 'production') {
  // En producción delegar logs a stdout para que el gestor de procesos/contenedores gestione la rotación
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
  const logsDir = path.join(__dirname, '../logs');
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir);
  }
  const accessLogStream = fs.createWriteStream(path.join(logsDir, 'access.log'), { flags: 'a' });
  app.use(morgan('combined', { stream: accessLogStream }));
}

// Configuración CORS con soporte de credenciales (cookies HTTP-Only)
const allowedOrigins = [
  'http://localhost:4200',
  'http://127.0.0.1:4200',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Permitir peticiones sin origen (curl, postman, apps móviles) o en lista blanca
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    // En desarrollo permitir orígenes locales y de red LAN privada
    if (
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error('Origen CORS no permitido'));
  },
  credentials: true, // Permitir envío y recepción de cookies
}));

// Webhook oficial de Stripe (debe ir ANTES de express.json() para recibir el body crudo)
app.post(
  '/api/webhooks/stripe',
  express.raw({ type: 'application/json' }),
  stripeWebhookCtrl.handleStripeWebhook
);

// Middlewares de parsing del body y cookies
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser()); // Habilitar lectura de req.cookies

// Rutas base bajo /api
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/profiles', profilesRouter);
app.use('/api/products', productsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/brands', brandsRouter);
app.use('/api/likes', likesRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/conversations', conversationsRouter);
app.use('/api/notifications', notificationsRouter);

// Manejo de rutas no encontradas (404)
app.use(notFound);

// Manejo centralizado de errores
app.use(errorHandler);

module.exports = app;
