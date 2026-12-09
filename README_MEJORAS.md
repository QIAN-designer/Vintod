# Hoja de Ruta de Mejoras — Vintod

Documento técnico de diseño e implementación para dos mejoras prioritarias sobre la arquitectura actual de **Vintod** (Express + Prisma/MongoDB + Socket.io + Stripe + Angular Standalone/Signals).

---

## Mejora 1: Notificaciones Reales en Tiempo Real (Campanita de la Navbar)

### Objetivo
Sustituir el indicador estático de la campanita en `NavbarComponent` por un sistema completo de notificaciones persistentes en MongoDB y entregadas al instante mediante **Socket.io**.

### Eventos a notificar
| Tipo (`type`) | Cuándo se dispara | Destinatario | Ruta de destino (`link`) |
|---|---|---|---|
| `NEW_OFFER` | Un comprador envía una oferta en el chat | Vendedor | `/messages/:conversationId` |
| `OFFER_UPDATED` | Se acepta, rechaza o contraoferta una oferta | Comprador / Vendedor | `/messages/:conversationId` |
| `ORDER_PAID` | Se confirma el pago de un pedido (`PAID`) | Vendedor de cada prenda | `/profile?tab=listings` |
| `NEW_REVIEW` | Un usuario deja una valoración en un perfil | Usuario valorado | `/profile?tab=reviews` |

### Modelo de Datos en Prisma (`backend/prisma/schema.prisma`)
```prisma
model Notification {
  id        String   @id @default(auto()) @map("_id") @db.ObjectId
  userId    String   @db.ObjectId
  type      String   // "NEW_OFFER" | "OFFER_UPDATED" | "ORDER_PAID" | "NEW_REVIEW"
  title     String
  message   String
  link      String?
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, isRead, createdAt(sort: Desc)])
  @@map("notifications")
}
```

### Endpoints REST (`/api/notifications`)
Todos protegidos con `authenticateJWT`:
- `GET /api/notifications`: devuelve las últimas 30 notificaciones del usuario autenticado + contador `unreadCount`.
- `PATCH /api/notifications/:id/read`: marca una notificación como leída (validación ABAC `notification.userId === req.user.id`).
- `PATCH /api/notifications/read-all`: marca todas las notificaciones del usuario como leídas.

### Tiempo Real (Socket.io)
- Reutilizar la sala personal ya existente `user:${userId}` en `backend/src/config/socket.js`.
- Al crear una notificación en `notifications.service.js`, emitir `emitToUser(userId, 'new_notification', notification)`.

### Frontend (Angular Signals)
- Crear `NotificationsStore` (`frontend/src/app/core/store/notifications.store.ts`) con:
  - `notifications = signal<AppNotification[]>([])`
  - `unreadCount = computed(() => this.notifications().filter(n => !n.isRead).length)`
  - Suscripción al evento `new_notification` de `SocketService`.
- En `NavbarComponent`:
  - Mostrar badge numérico real con `notificationsStore.unreadCount()`.
  - Desplegable glassmorphic con lista de notificaciones, botón **"Marcar todas como leídas"** y navegación directa al pulsar cada notificación.

---

## Mejora 4: Webhook Oficial de Stripe (`POST /api/webhooks/stripe`)

### Objetivo
Garantizar la consolidación de pagos incluso si el usuario cierra el navegador, pierde conexión o sufre un timeout justo después de que Stripe cobre la tarjeta (`payment_intent.succeeded`), manteniendo el backend como única fuente de verdad.

### Arquitectura ya preparada en Vintod
El proyecto ya cuenta con las piezas base listas para conectar:
- `stripeProvider.constructWebhookEvent(rawBody, signature)` en `backend/src/providers/stripe.provider.js`.
- `paymentsService.confirmPaymentByIntentId(stripePaymentIntentId)` en `backend/src/services/payments.service.js` (completamente idempotente).
- `ordersRepo.cancelPendingOrderTx(orderId)` para liberar reservas si llega `payment_intent.payment_failed` o `payment_intent.canceled`.

### Pasos de Implementación en Backend

1. **Middleware `express.raw` antes de `express.json()` en `backend/src/app.js`**:
   Stripe exige el cuerpo crudo (`Buffer`) para verificar la firma criptográfica `Stripe-Signature`:
   ```js
   app.post(
     '/api/webhooks/stripe',
     express.raw({ type: 'application/json' }),
     stripeWebhookCtrl.handleStripeWebhook
   );

   // Después van los parsers JSON normales:
   app.use(express.json({ limit: '10mb' }));
   ```

2. **Controlador `backend/src/ctrls/webhooks.ctrl.js`**:
   - Leer la cabecera `req.headers['stripe-signature']`.
   - Verificar el evento con `stripeProvider.constructWebhookEvent(req.body, signature)`.
   - Manejar eventos:
     - `payment_intent.succeeded`: invocar `await paymentsService.confirmPaymentByIntentId(event.data.object.id)`.
     - `payment_intent.canceled` / `payment_intent.payment_failed`: localizar el `Payment` por `stripePaymentIntentId` y, si el `Order` sigue `PENDING`, liberar la reserva.
   - Responder siempre `200 { received: true }` rápidamente para evitar reintentos innecesarios de Stripe.

3. **Variable de entorno en `backend/.env`**:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```

### Pruebas en Local con Stripe CLI
```bash
# 1. Iniciar sesión en Stripe CLI
stripe login

# 2. Reenviar eventos de Stripe hacia tu backend local
stripe listen --forward-to http://localhost:3000/api/webhooks/stripe

# 3. Copiar el whsec_... que imprime la CLI en backend/.env y disparar un evento de prueba:
stripe trigger payment_intent.succeeded
```

### Garantías de Seguridad e Idempotencia
- **Verificación criptográfica obligatoria**: cualquier petición sin firma válida `Stripe-Signature` se rechaza con `400`.
- **Idempotencia total**: si tanto el frontend (`POST /api/payments/:orderId/confirm`) como el webhook (`POST /api/webhooks/stripe`) llegan al mismo tiempo, el bloqueo condicional `where: { id: orderId, status: 'PENDING' }` en `markOrderAsPaidTx` garantiza que el stock se decrementa **una sola vez** y ambas llamadas responden con éxito sin errores.
