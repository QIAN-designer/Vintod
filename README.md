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
│   │   └── schema.prisma                # 14 modelos con relaciones e índices únicos
│   ├── src/
│   │   ├── config/                      # Conexión PrismaClient
│   │   ├── ctrls/                       # auth, users, profiles, products, categories, brands, likes, reviews, cart
│   │   ├── services/                    # Lógica de negocio (bloqueo pesimista, rotación JWT, medias, validaciones)
│   │   ├── repos/                       # Acceso a datos con Prisma
│   │   ├── routes/                      # Endpoints REST bajo /api/*
│   │   ├── schemas/                     # Esquemas de validación Zod
│   │   ├── middlewares/                 # auth (JWT + optionalJWT), rbac, abac, idempotency, validate, errorHandler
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
│       │   ├── services/                # ProductService, ProfileService, LikeService, ReviewService, CartService, AiService, ThemeService
│       │   └── store/                   # ProductsStore
│       ├── shared/components/           # Navbar, Footer, FilterBar, ThemeToggle, UserReviews, ReviewsAiSummary, ProfileLocationMap (Leaflet)
│       ├── layouts/                     # PublicLayout y AdminLayout
│       └── features/
│           ├── home/                    # Portada con categorías principales, marcas y top sellers
│           ├── auth/                    # Login y Registro (rutas independientes sin navbar)
│           ├── products/                # Catálogo (navegador 3 niveles), Shop Details (likes + añadir al carrito + valoraciones), Sell Product (campos dinámicos + ISBN)
│           ├── favorites/               # Apartado /favorites con prendas con like
│           ├── cart/                    # Carrito /cart con cantidades, totales e idempotencia
│           ├── profile/                 # Perfil /profile (Editar desplegable, Mapa Leaflet por CP, Mis anuncios, Valoraciones + Agente IA)
│           └── admin/                   # Dashboard, Productos, Papelera, Marcas, Categorías, Usuarios
│
├── start.js                             # Orquestador multiplataforma (backend + backendIA + frontend)
├── start.sh                             # Script de arranque para Linux/macOS
├── start.ps1                            # Script de arranque para Windows/PowerShell
├── docker-compose.yml                   # MongoDB 7.0 con Replica Set rs0
└── README.md
```

---

## 🛠️ Stack Tecnológico

### Backend & IA
* **Runtime:** [Node.js](https://nodejs.org/) (v18+)
* **Framework Web:** [Express.js](https://expressjs.com/)
* **Base de Datos:** [MongoDB](https://www.mongodb.com/) (Replica Set `rs0`)
* **ORM:** [Prisma ORM](https://www.prisma.io/) (v5.22)
* **Seguridad y Auth:** [Argon2](https://www.npmjs.com/package/argon2), [JWT](https://www.npmjs.com/package/jsonwebtoken) en cookies `httpOnly`, [Helmet](https://helmetjs.github.io/), [CORS](https://www.npmjs.com/package/cors), [Zod](https://zod.dev/)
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

# O multiplataforma con npm:
npm start
```

Accesos:
* **Marketplace Público:** [http://localhost:4200](http://localhost:4200)
* **Panel Admin:** [http://localhost:4200/admin](http://localhost:4200/admin)
* **Backend API:** [http://localhost:3000/api/products](http://localhost:3000/api/products)
* **Backend IA:** [http://localhost:3001/api/ai/health](http://localhost:3001/api/ai/health)

---

## 📡 Principales Endpoints de la API

| Módulo | Endpoints | Descripción |
|---|---|---|
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `GET /api/auth/me`, `POST /api/auth/logout` | Registro, login, rotación de refresh tokens en BD, cookies `httpOnly` y revocación en `backlist` |
| **Productos** | `GET/POST /api/products`, `GET /api/products/:id`, `GET /api/products/slug/:slug`, `PUT/PATCH/DELETE /api/products/:id`, `POST /api/products/:id/restore` | Catálogo con filtros jerárquicos, paginación, soft delete y restauración |
| **Categorías** | `GET /api/categories`, `GET /api/categories/tree`, `POST/PUT/DELETE /api/categories/:id` | Listado, árbol anidado de 3 niveles y administración |
| **Marcas / Perfiles** | `GET/POST/PUT/DELETE /api/brands`, `GET/PATCH /api/profiles/me`, `GET /api/profiles/:userId` | Gestión de marcas y perfiles públicos |
| **Likes y Favoritos** | `GET /api/likes/me`, `GET/POST/DELETE /api/likes/product/:productId` | Likes con control `409` contra duplicados y listado de favoritos |
| **Valoraciones** | `GET /api/reviews/me`, `GET/POST /api/reviews/user/:userId`, `DELETE /api/reviews/:reviewId` *(bloqueado `403`)* | Valoraciones con media automática y comentarios inmutables |
| **Carrito** | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:variantId`, `DELETE /api/cart` | Carrito protegido con bloqueo pesimista (`423`) e idempotencia (`DB_idempotency_keys`) |
| **IA (`:3001`)** | `GET /api/ai/health`, `POST /api/ai/ask`, `POST /api/ai/reviews-summary` | Chatbot de catálogo/prendas y agente resumen de valoraciones con Groq |

---

## 📄 Licencia

Proyecto con fines formativos y académicos para el ciclo de **Desarrollo de Aplicaciones Web (DAW)**.
