# SlotSync — Intelligent Resource Scheduling and Booking Management System

![Backend Tests](https://img.shields.io/badge/Backend%20Tests-26%2F26%20Passing-10b981)
![Stack](https://img.shields.io/badge/Stack-MERN%20(MongoDB%20%7C%20Express%20%7C%20React%20%7C%20Node)-2563eb)
![Frontend](https://img.shields.io/badge/Frontend-Vercel-0f172a)
![Backend](https://img.shields.io/badge/Backend-Render-4338ca)

**SlotSync** is a full-stack MERN resource scheduling and booking management system designed for booking meeting rooms, labs, workspaces, and equipment in discrete 15-minute intervals with a 5-minute temporary hold-and-confirm workflow and database-level double-booking prevention.

- **Live Frontend (Vercel):** https://client-psi-eight-50.vercel.app
- **Live Backend (Render):** https://slotsync-e1b3.onrender.com
- **Repository:** https://github.com/mohdasmabegum/SlotSync-

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [Project Objectives](#project-objectives)
3. [Main Features](#main-features)
4. [Technology Stack](#technology-stack)
5. [System Architecture](#system-architecture)
6. [Folder Structure](#folder-structure)
7. [MongoDB Database Design](#mongodb-database-design)
8. [API Endpoints](#api-endpoints)
9. [Booking Workflow](#booking-workflow)
10. [Double-Booking Prevention](#double-booking-prevention)
11. [Validation and Error Handling](#validation-and-error-handling)
12. [Testing Information](#testing-information)
13. [Installation & Environment Configuration](#installation--environment-configuration)
14. [Running Frontend and Backend](#running-frontend-and-backend)
15. [Live Deployment Links](#live-deployment-links)
16. [Screenshots](#screenshots)
17. [Demonstration Video](#demonstration-video)
18. [AI-Assisted Development Experience & Code0 Activities](#ai-assisted-development-experience--code0-activities)
19. [Additional Documentation](#additional-documentation)

---

## Problem Statement

Shared organizational resources—such as meeting rooms, R&D labs, workspaces, and specialized equipment—are frequently overbooked, left idle due to unconfirmed reservations, or managed across disconnected spreadsheets. Without atomic slot-level locking and automatic hold expiration, concurrent booking requests cause scheduling conflicts and poor resource utilization.

## Project Objectives

- Provide a centralized, real-time interface to manage resources and inspect 15-minute slot availability.
- Prevent double-booking atomically at the database level rather than relying solely on application-side checks.
- Support a 5-minute temporary hold (`pending` → `confirmed`) with automatic expiration and slot release.
- Handle client timezones accurately by storing UTC timestamps in MongoDB and converting local-day queries via `tzOffset`.
- Deliver a responsive, production-deployed MERN application on MongoDB Atlas, Render, and Vercel.

---

## Main Features

- **Dashboard:** Live summary metrics (Active Resources, Today's Bookings, Pending Holds, Confirmed), Today's Reservations, Upcoming Confirmed list, and Booking Summary breakdown.
- **Resource Management:** Create, edit, search, filter by type (`meeting_room`, `lab`, `workspace`, `equipment`, `other`), soft-deactivate, and reactivate resources.
- **15-Minute Availability Grid:** Interactive business-hours slot calendar (`07:00–21:45`) with Available, Selected, Pending, and Booked states, plus immediate slot release upon cancellation.
- **5-Minute Hold & Confirm Workflow:** Creating a booking places a 5-minute pending hold with a live countdown timer; expired holds are released automatically on startup, every 5 minutes, and before availability queries.
- **Schedule & Bookings Views:** Day/week schedule grid with click-to-book modal and filterable booking history (`All`, `Pending`, `Confirmed`, `Cancelled`).
- **Branding & Startup Experience:** Custom navy-and-blue SVG logo (`SlotSyncLogo`), SVG favicon, and centered startup splash screen (`"Smart Scheduling. Seamless Booking."`) with `prefers-reduced-motion` support.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, React Router DOM v6, Axios, CSS Modules |
| Backend | Node.js (≥ 18), Express 4, Joi, Helmet, CORS, dotenv |
| Database | MongoDB Atlas, Mongoose 8 |
| Testing | Jest 29, Supertest 6, `mongodb-memory-server` 9 |
| Hosting | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## System Architecture

```mermaid
flowchart LR
  User["React 18 + Vite SPA (Vercel)"] -->|HTTPS /api/* + tzOffset| API["Express.js API (Render)"]
  API --> MW["Helmet + CORS + Joi Validation"]
  MW --> CTRL["Controllers"]
  CTRL --> SVC["Services (Slot & Hold Logic)"]
  SVC --> ODM["Mongoose Models & Indexes"]
  ODM -->|TLS / SRV| DB[("MongoDB Atlas")]
```

See [docs/PROJECT_ARCHITECTURE.md](docs/PROJECT_ARCHITECTURE.md) for the full architectural breakdown.

---

## Folder Structure

```text
SlotSync-/
├── client/                     # React 18 + Vite frontend
│   ├── public/favicon.svg      # Branded SVG favicon
│   ├── src/
│   │   ├── components/         # Navbar, PageLayout, ResourceCard, ResourceForm,
│   │   │                       # BookingCard, BookingForm, Toast, SlotSyncLogo, SplashScreen
│   │   ├── hooks/              # useResources, useBookings
│   │   ├── pages/              # DashboardPage, ResourcesPage, ResourceDetailPage,
│   │   │                       # BookingsPage, SchedulePage
│   │   ├── services/api.js     # Axios client (VITE_API_URL + TZ_OFFSET)
│   │   └── styles/             # CSS Modules & global.css
│   ├── index.html              # Metadata, Open Graph tags, favicon
│   ├── vercel.json             # SPA fallback rewrite
│   └── vite.config.js          # Dev proxy (/api -> http://localhost:5000)
├── server/                     # Node.js + Express backend
│   ├── config/                 # constants.js, mongoose.js
│   ├── controllers/            # resourceController.js, bookingController.js
│   ├── middleware/             # validate.js (Joi schemas)
│   ├── models/                 # Resource.js, Booking.js
│   ├── routes/                 # resources.js, bookings.js
│   ├── services/               # resourceService.js, bookingService.js
│   ├── tests/                  # testSetup.js, api.test.js
│   ├── app.js                  # Express app, CORS, Helmet, error handler
│   ├── server.js               # DB connect, syncIndexes, hold cleanup, HTTP listen
│   └── .env.example            # Server environment variable template
├── docs/                       # Assessment & technical documentation
├── render.yaml                 # Render deployment blueprint
└── package.json                # npm workspaces & root scripts
```

---

## MongoDB Database Design

- **`resources` (`server/models/Resource.js`):** Stores `name`, `type` (`meeting_room`, `lab`, `workspace`, `equipment`, `other`), `capacity` (`>= 1`), `description`, `is_active` (soft-delete flag), and timestamps, with a unique index on `{ name: 1, type: 1 }`.
- **`bookings` (`server/models/Booking.js`):** Stores `resourceId` (ref `Resource`), `userName`, `start` (UTC), `end` (UTC), `status` (`pending`, `confirmed`, `cancelled`), `slots` (array of 15-min slot keys e.g. `"09:00-09:15"`), `expiresAt` (5-min hold deadline), and timestamps.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health check (`{ status: "ok" }`) |
| `GET` | `/api/resources` | List resources (`?includeInactive=true`) |
| `POST` | `/api/resources` | Create a resource |
| `GET` | `/api/resources/:id` | Get a single resource |
| `PUT` | `/api/resources/:id` | Update a resource |
| `DELETE` | `/api/resources/:id` | Deactivate a resource (`is_active: false`) |
| `PUT` | `/api/resources/:id/reactivate` | Reactivate a resource (`is_active: true`) |
| `GET` | `/api/bookings` | List bookings (`?resourceId=&status=&date=&tzOffset=`) |
| `POST` | `/api/bookings` | Create a booking with 5-minute pending hold |
| `GET` | `/api/bookings/:id` | Get a single booking |
| `PUT` | `/api/bookings/:id/confirm` | Confirm a pending booking before `expiresAt` |
| `PUT` | `/api/bookings/:id/cancel` | Cancel a booking and release its slots |
| `GET` | `/api/bookings/availability` | Get 15-min slot availability (`?resourceId=&date=&tzOffset=`) |
| `GET` | `/api/bookings/availability/week` | Get 7-day availability (`?resourceId=&startDate=&tzOffset=`) |
| `POST` | `/api/bookings/release-expired` | Manually release expired pending holds |

Full request/response contracts are documented in [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).

---

## Booking Workflow

1. **Select Slots:** User picks one or more contiguous 15-minute slots on a resource's calendar.
2. **Create Hold (`POST /api/bookings`):** Server validates rules, computes `slots[]`, sets `status: "pending"` and `expiresAt = now + 5 minutes`, and saves to MongoDB.
3. **Confirm (`PUT /api/bookings/:id/confirm`):** If confirmed before `expiresAt`, status becomes `"confirmed"`. Expired holds return HTTP `410`.
4. **Cancel / Expire (`PUT /api/bookings/:id/cancel`):** Sets `status: "cancelled"` and clears `slots = []`, immediately freeing the slots for future bookings.

---

## Double-Booking Prevention

Each booking expands its `[start, end)` range into discrete 15-minute slot keys (e.g., `["09:00-09:15", "09:15-09:30"]`). A **partial unique multikey index** on `{ resourceId: 1, slots: 1 }` with `partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } }` enforces at the MongoDB engine level that no two active bookings for the same resource can share any 15-minute slot. Duplicate attempts throw MongoDB error `11000`, mapped to HTTP `409 Conflict`, while cancelled bookings (`slots: []`) are excluded from the index so multiple cancellations never collide.

---

## Validation and Error Handling

- **Joi Middleware (`server/middleware/validate.js`):** Validates `resourceId` (24-char hex), `userName`, ISO-8601 `start`/`end` dates, resource `name`, `type`, and `capacity` before controllers execute.
- **Service-Layer Business Rules (`server/services/bookingService.js`):** Enforces active resource existence, `end > start`, 15-minute boundary alignment, minimum 15-minute duration, and maximum 4-hour duration (`240` minutes).
- **Centralized Error Handler (`server/app.js`):** Maps MongoDB `11000` → `409`, `ValidationError` / `CastError` → `400`, and custom service errors (`404`, `410`, `400`) to consistent JSON responses.

---

## Testing Information

- **Backend Integration Tests:** `26/26` passing in `server/tests/api.test.js` using Jest, Supertest, and `mongodb-memory-server`.
- **Run Tests:**
  ```bash
  npm test --workspace=server
  ```
- **Frontend Production Build:**
  ```bash
  npm run build
  ```
See [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) for the complete test matrix and live verification results.

---

## Installation & Environment Configuration

### Prerequisites
- Node.js `>= 18`
- npm `>= 9`
- MongoDB Atlas cluster

### Setup
```bash
git clone https://github.com/mohdasmabegum/SlotSync-.git
cd SlotSync-
npm run install:all
cp server/.env.example server/.env
```

### `server/.env`
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>
PORT=5000
NODE_ENV=development
# Production only — comma-separated allowed frontend origins:
# ALLOWED_ORIGINS=https://client-psi-eight-50.vercel.app
```

### `client/.env` (optional — production cross-origin only)
In local development, Vite proxies `/api` to `http://localhost:5000` automatically. For separate-origin production deployments, set:
```env
VITE_API_URL=https://slotsync-e1b3.onrender.com/api
```

---

## Running Frontend and Backend

```bash
# Development (runs Express on :5000 and Vite on :3000 concurrently)
npm run dev

# Production build (client) & start (server)
npm run build
NODE_ENV=production npm start
```

---

## Live Deployment Links

| Service | Platform | URL |
|---|---|---|
| Frontend | Vercel | https://client-psi-eight-50.vercel.app |
| Backend API | Render | https://slotsync-e1b3.onrender.com |
| Health Check | Render | https://slotsync-e1b3.onrender.com/health |

---

## Screenshots

### Splash Screen
![SlotSync Splash Screen](docs/screenshots/01-splash-screen.jpg)

### Dashboard
![SlotSync Dashboard](docs/screenshots/02-dashboard.png)

### Resources Management & Add Resource Modal
![Resources Page](docs/screenshots/03-resources.png)
![Add Resource Modal](docs/screenshots/04-add-resource-modal.png)

### 15-Minute Slot Availability & Booking Panel
![Slot Availability and Booking](docs/screenshots/05-slot-availability-booking.png)

### Weekly Schedule & Quick Book Modal
![Schedule Week View and Book Slot Modal](docs/screenshots/06-schedule-book-slot-modal.png)

### Bookings History & Status Filters
![Bookings Management Page](docs/screenshots/07-bookings-history.png)

---

## Demonstration Video

- Local demonstration recordings (`Test recording.mp4`, `testing 2.mp4`) are stored outside the Git repository; attach or link the final screen recording in your assessment submission portal.

---

## AI-Assisted Development Experience & Code0 Activities

SlotSync was built using AI-assisted workflows with clear separation between human architectural decisions, **Amazon Q Developer** (used as the Code0 tool for core MERN implementation, commits `83ce359`–`9292717`), and **Antigravity** (production deployment, partial-index bug fix, branding, and documentation, commits `3b00a9a`–`497c63e`).

### Five Code0 Activities (Amazon Q Developer)
1. **Project Setup & MERN Monorepo Architecture:** Configured root npm workspaces (`client/` + `server/`), Vite `/api` proxy to port 5000, and `concurrently` dev workflow. Commits: `83ce359`, `88b20ca`.
2. **MongoDB Atlas Integration & Mongoose Models:** Implemented `server/config/mongoose.js` with fail-fast on missing URI, `server/config/constants.js` as single source of truth for all business rule numbers, and the `Resource` and `Booking` Mongoose schemas. Commits: `aa2880f`, `88b20ca`.
3. **Backend REST API Development:** Built layered routes → controllers → services architecture for resources and bookings, including daily/weekly availability, expired-hold cleanup, and centralized error handling. Commit: `88b20ca`.
4. **Booking Validation & Double-Booking Prevention:** Implemented `buildSlots` for 15-minute slot expansion, all service-layer validation rules, Joi middleware, and a compound unique multikey index on `{ resourceId, slots }` to prevent overlapping bookings at the database level. Commits: `88b20ca`, `284eb81`.
5. **Debugging, Security Cleanup & Environment Hardening:** Identified and removed accidentally committed credentials from `server/.env.example`, hardened `.gitignore` to cover all `.env` variants and build outputs, and verified builds and tests after cleanup. Commit: `9292717`.

Full details, prompts, commit hashes, tool attribution, and evidence gaps are recorded in [docs/CODE0_ACTIVITY_LOG.md](docs/CODE0_ACTIVITY_LOG.md).

---

## Additional Documentation

- [docs/CODE0_ACTIVITY_LOG.md](docs/CODE0_ACTIVITY_LOG.md)
- [docs/PROJECT_ARCHITECTURE.md](docs/PROJECT_ARCHITECTURE.md)
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md)
