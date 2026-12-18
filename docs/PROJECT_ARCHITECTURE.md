# SlotSync — System Architecture

## 1. Overview

SlotSync is a full-stack MERN (MongoDB, Express.js, React, Node.js) application structured as an npm workspace monorepo (`client/` and `server/`). It separates presentation, HTTP routing, business logic, and persistence into distinct layers.

```mermaid
flowchart LR
  User["User Browser (React 18 + Vite)"] -->|HTTPS /api/* + tzOffset| Express["Express.js API (Render)"]
  Express --> Middleware["Helmet + CORS + Joi Validation"]
  Middleware --> Controllers["Controllers (resources, bookings)"]
  Controllers --> Services["Services (business rules, slot math)"]
  Services --> Mongoose["Mongoose ODM"]
  Mongoose -->|TLS / SRV| Atlas[("MongoDB Atlas (resources, bookings)")]
```

---

## 2. Monorepo Structure

```text
SlotSync-/
├── client/                     # React 18 + Vite SPA (deployed to Vercel)
│   ├── public/
│   │   └── favicon.svg         # Branded SVG favicon
│   ├── src/
│   │   ├── components/         # Navbar, PageLayout, ResourceCard, ResourceForm,
│   │   │                       # BookingCard, BookingForm, Toast, SlotSyncLogo, SplashScreen
│   │   ├── hooks/              # useResources, useBookings
│   │   ├── pages/              # DashboardPage, ResourcesPage, ResourceDetailPage,
│   │   │                       # BookingsPage, SchedulePage
│   │   ├── services/           # api.js (Axios instance + TZ_OFFSET injection)
│   │   ├── styles/             # CSS Modules + global.css
│   │   ├── App.jsx             # React Router v6 routes + SplashScreen
│   │   ├── constants.js        # Resource type labels & icons
│   │   └── main.jsx            # React root mount
│   ├── index.html              # Title, meta description, Open Graph, favicon
│   ├── vercel.json             # SPA fallback rewrite (/(.*) -> /index.html)
│   └── vite.config.js          # Dev proxy (/api -> localhost:5000) & build config
├── server/                     # Node.js + Express API (deployed to Render)
│   ├── config/
│   │   ├── constants.js        # SLOT_MINUTES=15, HOLD_MINUTES=5, MAX_BOOKING_HOURS=4
│   │   └── mongoose.js         # MongoDB Atlas connection (MONGODB_URI)
│   ├── controllers/            # resourceController.js, bookingController.js
│   ├── middleware/             # validate.js (Joi request body schemas)
│   ├── models/                 # Resource.js, Booking.js (Mongoose schemas & indexes)
│   ├── routes/                 # resources.js, bookings.js
│   ├── services/               # resourceService.js, bookingService.js
│   ├── tests/                  # testSetup.js (mongodb-memory-server), api.test.js
│   ├── app.js                  # Express app, CORS, Helmet, routes, error handler
│   ├── server.js               # Startup: connectDB -> syncIndexes -> releaseExpiredHolds -> listen
│   └── .env.example            # Environment variable template
├── docs/                       # Assessment & technical documentation
├── render.yaml                 # Render Blueprint deployment configuration
└── package.json                # Root npm workspaces & scripts
```

---

## 3. Backend Layered Architecture

1. **Routes (`server/routes/`)**: Maps REST endpoints to controllers and applies Joi validation middleware (`validateResource`, `validateBooking`). Static routes (`/availability`, `/availability/week`, `/release-expired`) are registered before `/:id` to prevent route parameter collisions.
2. **Middleware (`server/middleware/validate.js`)**: Validates incoming JSON payloads using Joi (`abortEarly: false`), returning HTTP `400` with structured error details before hitting the service layer.
3. **Controllers (`server/controllers/`)**: Extract query/path/body parameters, invoke service functions, and forward errors via `next(err)` to the centralized error handler in `app.js`.
4. **Services (`server/services/`)**: Enforce scheduling rules (15-minute alignment, 15-minute minimum, 4-hour maximum, 5-minute hold expiry, timezone offset conversion, and expired-hold cleanup).
5. **Models (`server/models/`)**: Define Mongoose schemas, pre-save hooks (`buildSlots`), and MongoDB indexes.

---

## 4. Database Design (MongoDB Atlas)

### `resources` Collection (`server/models/Resource.js`)

| Field | Type | Constraints / Notes |
|---|---|---|
| `name` | String | Required, trimmed, max 100 chars |
| `type` | String | Required, enum: `meeting_room`, `lab`, `workspace`, `equipment`, `other` |
| `capacity` | Number | Required, integer `>= 1` |
| `description` | String | Optional, trimmed |
| `is_active` | Boolean | Default `true` (soft-delete support) |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose `timestamps: true` |

- **Index:** `{ name: 1, type: 1 }` (`unique: true`).

### `bookings` Collection (`server/models/Booking.js`)

| Field | Type | Constraints / Notes |
|---|---|---|
| `resourceId` | ObjectId | Required, ref `Resource`, indexed |
| `userName` | String | Required, trimmed |
| `start` | Date | Required, UTC timestamp on 15-min boundary |
| `end` | Date | Required, UTC timestamp `> start`, max +4 hours |
| `status` | String | Enum: `pending`, `confirmed`, `cancelled` (default `pending`) |
| `slots` | `[String]` | 15-min UTC slot keys e.g. `["09:00-09:15", "09:15-09:30"]`; cleared (`[]`) on cancellation |
| `expiresAt` | Date | Required, indexed (`created + 5 minutes`) |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose `timestamps: true` |

- **Indexes:**
  - `{ resourceId: 1, slots: 1 }` (`unique: true`, `partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } }`)
  - `{ status: 1, resourceId: 1 }`

---

## 5. Booking Lifecycle & Double-Booking Prevention

```mermaid
stateDiagram-v2
  [*] --> pending: POST /api/bookings (5-min hold, slots populated)
  pending --> confirmed: PUT /api/bookings/:id/confirm (before expiresAt)
  pending --> cancelled: PUT /api/bookings/:id/cancel OR hold expires (slots = [])
  confirmed --> cancelled: PUT /api/bookings/:id/cancel (slots = [])
```

- **Atomic Conflict Prevention:** When a booking is created, `buildSlots(start, end)` generates discrete 15-minute slot strings stored in `slots[]`. MongoDB's partial unique multikey index on `{ resourceId: 1, slots: 1 }` guarantees that no two `pending` or `confirmed` bookings for the same resource can share any 15-minute slot, even under concurrent requests. Duplicate attempts return MongoDB error `11000`, which `app.js` maps to HTTP `409 Conflict`.
- **Safe Multiple Cancellations:** Because the unique index uses `partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } }`, cancelled bookings (`slots: []`) are excluded from the uniqueness constraint, allowing any number of cancelled bookings per resource.
- **Timezone Handling:** All dates are stored in UTC. `client/src/services/api.js` sends `tzOffset = new Date().getTimezoneOffset()` so the server computes local-day boundaries accurately for `/api/bookings` and `/api/bookings/availability`.
