# 🛍️ Vintod — Marketplace & Admin Platform

Plataforma full-stack de compraventa de moda circular y artículos de segunda mano entre particulares inspirada en Vinted.  
El proyecto está estructurado en **tres servicios desacoplados**:
- **Backend API REST (`backend/`, puerto `3000`)**: arquitectura en capas (Routes → Middlewares/Zod → Controllers → Services → Repositories → Prisma ORM + MongoDB Replica Set).
- **Backend de IA (`backendIA/`, puerto `3001`)**: microservicio Express + **Groq SDK** para el asistente de catálogo/productos y el agente de resumen de valoraciones de usuarios.
- **Frontend SPA (`frontend/`, puerto `4200`)**: Angular 18+ (Standalone Components, Angular Signals, Tailwind CSS con modo claro/oscuro, SweetAlert2 y Leaflet).

---

## 🏗️ Arquitectura del Sistema

```mermaid
flowchart TD
    subgraph Frontend["Frontend SPA (Angular 18+ · :4200)"]
        UI["Páginas y Componentes Standalone"]
        Store["Estado Reactivo (Angular Signals, sin auth en localStorage)"]
        Int["Interceptores (Auth Refresh Queue, Error, Loading)"]
        Map["Mapa Leaflet (OpenStreetMap claro/oscuro)"]
        UI --> Store
        UI --> Map
        Store --> Int
    end

    subgraph Backend["Backend API REST (Node.js + Express · :3000)"]
        Routes["Rutas y Middlewares (JWT httpOnly, RBAC, ABAC, Zod, Idempotencia)"]
        Ctrls["Controladores"]
        Services["Servicios (Bloqueo pesimista, Lógica de negocio)"]
        Repos["Repositorios (Prisma ORM)"]
        Routes --> Ctrls --> Services --> Repos
    end

    subgraph BackendIA["Backend IA (Express + Groq SDK · :3001)"]
        AIRoutes["/api/ai/ask · /api/ai/reviews-summary"]
        Groq["Groq LLM API"]
        AIRoutes --> Groq
    end

    subgraph Database["Persistencia (MongoDB Replica Set rs0 · :27017)"]
        DB[(Colecciones MongoDB)]
        Repos -->|Transacciones e Índices Únicos| DB
    end

    Int -->|HTTP REST + Cookies httpOnly| Routes
    UI -->|HTTP JSON| AIRoutes
```

---

## 📂 Estructura del Proyecto

```text
VIntod/
├── backend/                             # API REST (Node.js + Express + Prisma ORM + MongoDB)
│   ├── prisma/
│   │   └── schema.prisma                # 20 modelos con relaciones e índices únicos (incl. Orders, Bookings, Payments, Conversations, Messages)
│   ├── src/
│   │   ├── config/                      # Conexión PrismaClient y servidor Socket.io autenticado
│   │   ├── providers/                   # Adaptador StripeProvider (PaymentIntents)
│   │   ├── ctrls/                       # auth, users, profiles, products, categories, brands, likes, reviews, cart, orders, payments, conversations
│   │   ├── services/                    # Lógica de negocio (bloqueo pesimista, reservas 15 min, Stripe, chat/ofertas, rotación JWT)
│   │   ├── repos/                       # Acceso a datos con Prisma y transacciones atómicas
│   │   ├── routes/                      # Endpoints REST bajo /api/*
│   │   ├── schemas/                     # Esquemas de validación Zod
│   │   ├── middlewares/                 # auth (JWT + optionalJWT), rbac, abac, idempotency, validate, rateLimit, errorHandler
│   │   └── utils/                       # JWT (jti UUID) y Argon2
│   ├── seed.js                          # Seed inicial de usuarios, marcas y productos
│   ├── seedCategories.js                # Seed idempotente de las 239 categorías y subcategorías (3 niveles)
│   └── package.json
│
├── backendIA/                           # Microservicio de IA con Groq SDK
│   ├── src/
│   │   ├── routes/ai.routes.js          # /api/ai/health, /api/ai/ask, /api/ai/reviews-summary
│   │   ├── ctrls/ai.ctrl.js
│   │   ├── services/ai.service.js       # Asistente de catálogo/producto + Agente resumen de valoraciones
│   │   └── schemas/ai.schemas.js
│   └── package.json
│
├── frontend/                            # SPA Angular 18+ (Standalone Components, Signals, Tailwind CSS)
│   └── src/app/
│       ├── core/
│       │   ├── auth/                    # AuthStore (en memoria), AuthService, authInterceptor, guards
│       │   ├── interceptors/            # errorInterceptor, loadingInterceptor
│       │   ├── models/                  # Interfaces TypeScript
│       │   ├── services/                # ProductService, ProfileService, LikeService, ReviewService, CartService, BookingService, PaymentService, SocketService, LocationGeoService, AiService, ThemeService
│       │   └── store/                   # ProductsStore
│       ├── shared/components/           # Navbar (badge carrito y mensajes), Footer, FilterBar, ThemeToggle, UserReviews, ReviewsAiSummary, ProfileLocationMap (Leaflet)
│       ├── layouts/                     # PublicLayout y AdminLayout
│       └── features/
│           ├── home/                    # Portada con categorías principales, marcas y top sellers
│           ├── auth/                    # Login y Registro (rutas independientes sin navbar)
│           ├── products/                # Catálogo (categorías 3 niveles, Explorar por ciudad + Mapa Leaflet, etiquetas Disponible/Reservado/Vendido), Shop Details (ofertas, chat, likes, carrito, valoraciones), Sell Product
│           ├── chat/                    # Bandeja de entrada y chat en tiempo real (/messages, /messages/:id) con ofertas y contraofertas
│           ├── favorites/               # Apartado /favorites con prendas con like
│           ├── cart/                    # Carrito /cart con cantidades, precio acordado (agreedPrice), totales e idempotencia
│           ├── checkout/                # Pasarela de pago Stripe PaymentIntents (/checkout/:orderId) con cuenta atrás de 15 min y cancelación
│           ├── profile/                 # Perfil /profile (Editar desplegable, Mapa Leaflet por CP, Mis anuncios, Mis reservas, Valoraciones + Agente IA)
│           └── admin/                   # Dashboard, Productos, Papelera, Marcas, Categorías, Usuarios, Pedidos/Reservas en tiempo real
│
├── start.js                             # Orquestador multiplataforma con selector Localhost / Red local (LAN)
├── start.sh                             # Script de arranque para Linux/macOS
├── start.ps1                            # Script de arranque para Windows/PowerShell
├── docker-compose.yml                   # MongoDB 7.0 con Replica Set rs0
├── README_MEJORAS.md                    # Hoja de ruta técnica (Notificaciones en tiempo real y Webhook de Stripe)
└── README.md
```

---

## 🛠️ Stack Tecnológico

### Backend & IA
* **Runtime:** [Node.js](https://nodejs.org/) (v18+)
* **Framework Web:** [Express.js](https://expressjs.com/)
* **Base de Datos:** [MongoDB](https://www.mongodb.com/) (Replica Set `rs0`)
* **ORM:** [Prisma ORM](https://www.prisma.io/) (v5.22)
* **Seguridad y Auth:** [Argon2](https://www.npmjs.com/package/argon2), [JWT](https://www.npmjs.com/package/jsonwebtoken) en cookies `httpOnly`, [Helmet](https://helmetjs.github.io/), [CORS](https://www.npmjs.com/package/cors) estricto (localhost + LAN privada en dev), [express-rate-limit](https://www.npmjs.com/package/express-rate-limit), [Zod](https://zod.dev/)
* **Pagos y Tiempo Real:** [Stripe PaymentIntents](https://stripe.com/docs/payments/payment-intents) (`stripe` + `@stripe/stripe-js`) y [Socket.io](https://socket.io/) (`socket.io` + `socket.io-client`)
* **Inteligencia Artificial:** [Groq SDK](https://www.npmjs.com/package/groq-sdk) (`backendIA`)

### Frontend
* **Framework:** [Angular 18+](https://angular.dev/) (Standalone Components + Signals + `APP_INITIALIZER`)
* **Estilos:** [Tailwind CSS](https://tailwindcss.com/) con soporte completo de **modo claro y oscuro**
* **Mapas:** [Leaflet](https://leafletjs.com/) + OpenStreetMap + Nominatim (geocodificación por Código Postal)
* **UI / Feedback:** [SweetAlert2](https://sweetalert2.github.io/), [ngx-skeleton-loader](https://www.npmjs.com/package/ngx-skeleton-loader), Material Symbols

---

## 💾 Modelo de Datos (Prisma + MongoDB)

```mermaid
erDiagram
    ROLE ||--o{ USER : "tiene"
    USER ||--|| PROFILE : "posee"
    USER ||--o{ PRODUCT : "publica"
    USER ||--o{ REFRESH_TOKEN : "sesiones"
    USER ||--o{ LIKE : "da like"
    USER ||--o{ REVIEW : "escribe / recibe"
    USER ||--|| CART : "tiene"
    USER ||--o{ IDEMPOTENCY_KEY : "claves"
    CATEGORY ||--o{ CATEGORY : "jerarquia 3 niveles"
    CATEGORY ||--o{ PRODUCT : "clasifica"
    BRAND ||--o{ PRODUCT : "marca"
    PRODUCT ||--o{ PRODUCT_VARIANT : "contiene (Cascade)"
    PRODUCT ||--o{ LIKE : "recibe (Cascade)"
    PRODUCT_VARIANT ||--o{ PRODUCT_IMAGE : "fotos (Cascade)"
    PRODUCT_VARIANT ||--o{ CART_ITEM : "en carrito (Cascade)"
    CART ||--o{ CART_ITEM : "contiene (Cascade)"
```

### Reglas de Integridad y Concurrencia Aplicadas
1. **Autenticación segura sin `localStorage`:**
   * Los tokens viajan en cookies `httpOnly` (`access_token` y `refresh_token`). Al recargar la página (`APP_INITIALIZER`), la sesión se restaura mediante `GET /api/auth/me`.
   * El interceptor de Angular gestiona una cola compartida de `POST /api/auth/refresh` ante `401` y fuerza `POST /api/auth/logout` si el `refresh_token` caduca.
   * Al cerrar sesión se eliminan físicamente los `RefreshToken` en BD y se revoca el `access_token` vigente en `backlist`.
2. **Likes sin duplicados:**
   * Índice único compuesto `@@unique([userId, productId])` en `likes` + validación de servicio que devuelve **`409 Conflict`** si se intenta dar like dos veces.
3. **Valoraciones inmutables:**
   * Índice único `@@unique([authorId, targetUserId])` en `reviews`, prohibición de autovalorarse (`400`) y bloqueo explícito de borrado (`DELETE /api/reviews/:id` → **`403 Forbidden`**).
4. **Carrito con Bloqueo Pesimista e Idempotencia:**
   * **Bloqueo pesimista atómico** en `Cart` (`lockedBy`, `lockedUntil` con TTL anti-deadlock y reintentos con backoff; devuelve **`423 Locked`** si persiste el bloqueo) para serializar escrituras concurrentes y evitar sobreventa de stock.
   * **Idempotencia** mediante la colección `DB_idempotency_keys` y cabecera `Idempotency-Key` (reproducción de respuesta con `X-Idempotent-Replayed: true` o **`409 Conflict`** si cambia el payload o sigue en curso).

---

## 🎯 Funcionalidades Principales

### 🛒 Marketplace, Catálogo y Venta
* **Árbol de 239 Categorías y Subcategorías (3 niveles):** Mujer, Hombre, Niños y Bebés, Hogar, Electrónica, Entretenimiento, Mascotas y Deporte y aire libre, con filtrado jerárquico (filtrar por una categoría padre incluye todas sus subcategorías).
* **Barra de Filtros Dinámica:** Categorías reales desde `/api/categories/tree`, marcas y tallas adaptadas a cada categoría, filtro de estado, slider dual de precio y ordenación.
* **Publicar Prenda (`/products/new`):** Selector en cascada de 3 desplegables y **campos dinámicos por categoría** (ej. **Libros** con autocompletado por **ISBN** vía Open Library, **Electrónica** con modelo/almacenamiento/RAM/batería, **Calzado** con tallas EU, **Belleza** con precintado, **Hogar**, **Mascotas**, **Deporte**, etc.).
* **Shop Details (`/products/:id` y `/shop/:slug`):** Galería de imágenes, componente exclusivo `ProductLikeButton`, botón **Añadir al carrito**, valoraciones del vendedor y chatbot IA.

### ❤️ Favoritos y Carrito
* **Favoritos (`/favorites`):** Accesible desde el icono de corazón en la navbar, muestra las prendas con like real en MongoDB (`GET /api/likes/me`).
* **Carrito (`/cart`):** Accesible desde el icono con contador en vivo en la navbar; permite añadir variantes, ajustar cantidades respetando stock, eliminar artículos y vaciar el carrito con idempotencia y bloqueo pesimista.

### 👤 Perfil de Usuario (`/profile`)
* **Editar perfil desplegable:** Botón **Editar perfil** que despliega y oculta el formulario de edición pública.
* **Mapa Leaflet por Código Postal:** Muestra la ubicación aproximada (radio de privacidad) geocodificada según el CP del usuario con estilo reactivo a **modo claro y modo oscuro**.
* **Mis anuncios:** Listado de prendas publicadas por el usuario con acceso directo a edición.
* **Valoraciones + Agente IA:** Media global calculada automáticamente, distribución por estrellas (`5★ → 1★`), listado de comentarios y **Agente IA (Vintod AI / Groq)** que resume la reputación, puntos fuertes y aspectos a tener en cuenta.

### 🛡️ Panel de Administración (`/admin`)
* Dashboard con KPIs, gestión de prendas, papelera de reciclaje (`soft delete` + restauración), gestión de usuarios, marcas y categorías.

---

## 🚀 Puesta en Marcha Rápida

### 1. Prerrequisitos
* [Node.js](https://nodejs.org/) (v18+)
* [Docker](https://www.docker.com/) y Docker Compose (MongoDB 7.0 con Replica Set `rs0`)
* Clave de API de [Groq](https://console.groq.com/) para `backendIA/.env` (`GROQ_API_KEY`)

### 2. Iniciar MongoDB con Replica Set `rs0`
```bash
docker compose up -d
```

### 3. Instalar dependencias y preparar la BBDD
```bash
npm --prefix backend install
npm --prefix backendIA install
npm --prefix frontend install

cd backend
npx prisma generate
npx prisma db push
npm run seed
npm run seed:categories
cd ..
```

Variables de entorno de ejemplo:
* `backend/.env`:
  ```ini
  PORT=3000
  DATABASE_URL=mongodb://<usuario>:<contraseña>@127.0.0.1:27017/vintod_db?authSource=admin&replicaSet=rs0&directConnection=true
  JWT_SECRET=tu_clave_secreta_jwt
  JWT_REFRESH_SECRET=tu_clave_secreta_refresh
  ```
* `backendIA/.env`:
  ```ini
  PORT=3001
  GROQ_API_KEY=tu_api_key_de_groq
  GROQ_MODEL=openai/gpt-oss-20b
  ```

### 4. Arrancar todo a la vez (`backend` + `backendIA` + `frontend`)
Desde la raíz del proyecto:
```bash
# En Linux / macOS:
./start.sh

# En Windows (PowerShell):
.\start.ps1

# O multiplataforma con npm / node (permite elegir Localhost o Red local LAN):
node start.js          # Menú interactivo: [1] Localhost | [2] Red local (LAN)
node start.js --lan    # Arranque directo en red local (0.0.0.0:4200 + host dinámico)
node start.js --local  # Arranque directo solo en localhost
```

Accesos:
* **Marketplace Público:** [http://localhost:4200](http://localhost:4200) *(o `http://<TU_IP_LAN>:4200` en modo LAN)*
* **Panel Admin:** [http://localhost:4200/admin](http://localhost:4200/admin)
* **Backend API:** [http://localhost:3000/api/products](http://localhost:3000/api/products)
* **Backend IA:** [http://localhost:3001/api/ai/health](http://localhost:3001/api/ai/health)

---

## ✨ Funcionalidades Destacadas Recientes

* **Pagos con Stripe PaymentIntents + Reservas de 15 minutos:**
  * Un único `PaymentIntent` por pedido (`idempotencyKey = vintod_order_<orderId>`), importes calculados exclusivamente en BD y protección contra doble clic.
  * Al iniciar el checkout la prenda pasa a `reserved` durante **15 minutos** con cuenta atrás en vivo; si expira o el usuario cancela/cierra/recarga antes de pagar (`POST /api/orders/:orderId/cancel` con `keepalive`), el pedido se cancela, la prenda vuelve a `available` y los artículos se restauran automáticamente al carrito.
  * Al confirmarse el pago (`PAID`), se decrementa `ProductVariant.stock` de forma atómica y la prenda pasa a `sold`.
* **Chat Privado y Negociación de Ofertas en Tiempo Real (Socket.io):**
  * Conversaciones privadas por prenda (`/messages`, `/messages/:id`) con validación ABAC, ofertas con límite mínimo del 50%, aceptar/rechazar/contraofertar y aplicación automática del precio acordado (`agreedPrice`) al añadir o actualizar el carrito.
* **Explorar por Ciudad y Mapa Interactivo en el Catálogo:**
  * Toggle **Lista | Mapa** (Leaflet con pines de precio y filtro por zona visible), chips rápidos de ciudades con contador real sincronizados con la URL, buscador ciudad/CP con autocompletado, radio de distancia Haversine (*Cerca de mí*), filtro *Entrega en mano* y ordenación por *Más cercanos*.
* **Etiquetas de Estado en Cards de Producto:**
  * Badges visuales **Disponible** (verde), **Reservado** (ámbar) y **Vendido** (rojo) en cada card del catálogo y perfil.

---

## 📡 Principales Endpoints de la API

| Módulo | Endpoints | Descripción |
|---|---|---|
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `GET /api/auth/me`, `POST /api/auth/logout` | Registro y login con rate limiting, rotación de refresh tokens en BD, cookies `httpOnly` y revocación en `backlist` |
| **Productos** | `GET/POST /api/products`, `GET /api/products/:id`, `GET /api/products/slug/:slug`, `PUT/PATCH/DELETE /api/products/:id`, `POST /api/products/:id/restore` | Catálogo con filtros jerárquicos, paginación, soft delete y restauración |
| **Categorías** | `GET /api/categories`, `GET /api/categories/tree`, `POST/PUT/DELETE /api/categories/:id` | Listado, árbol anidado de 3 niveles y administración |
| **Marcas / Perfiles** | `GET/POST/PUT/DELETE /api/brands`, `GET/PATCH /api/profiles/me`, `GET /api/profiles/:userId` | Gestión de marcas y perfiles públicos |
| **Likes y Favoritos** | `GET /api/likes/me`, `GET/POST/DELETE /api/likes/product/:productId` | Likes con control `409` contra duplicados y listado de favoritos |
| **Valoraciones** | `GET /api/reviews/me`, `GET/POST /api/reviews/user/:userId`, `DELETE /api/reviews/:reviewId` *(bloqueado `403`)* | Valoraciones con media automática y comentarios inmutables |
| **Carrito** | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:variantId`, `DELETE /api/cart` | Carrito protegido con bloqueo pesimista (`423`), idempotencia (`DB_idempotency_keys`) y soporte de `agreedPrice` |
| **Pedidos y Reservas** | `POST /api/orders/checkout`, `POST /api/orders/from-cart`, `GET /api/orders/:orderId`, `POST /api/orders/:orderId/cancel`, `GET /api/bookings/me`, `GET /api/bookings` *(ADMIN)* | Creación de pedidos `PENDING`, reserva de 15 min, cancelación con restauración de carrito e historial para usuario y Admin |
| **Pagos (Stripe)** | `POST /api/payments/:orderId/intent`, `POST /api/payments/:orderId/confirm` | Creación/reutilización de `PaymentIntent` único y confirmación atómica e idempotente (`Order/Payment → PAID`, `Product → sold`, `stock - qty`) |
| **Chat y Ofertas** | `POST/GET /api/conversations`, `GET/POST /api/conversations/:id/messages`, `POST /api/conversations/:id/offers`, `PATCH /api/conversations/:id/offers/:messageId` | Mensajería privada en tiempo real (Socket.io + REST) y negociación de ofertas (`ACCEPT`, `REJECT`, `COUNTER`) |
| **IA (`:3001`)** | `GET /api/ai/health`, `POST /api/ai/ask`, `POST /api/ai/reviews-summary` | Chatbot de catálogo/prendas y agente resumen de valoraciones con Groq |

> 📌 Consulta también [README_MEJORAS.md](./README_MEJORAS.md) para la hoja de ruta técnica de Notificaciones en tiempo real y Webhooks de Stripe.

---

## 📄 Licencia

Proyecto con fines formativos y académicos para el ciclo de **Desarrollo de Aplicaciones Web (DAW)**.
