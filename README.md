# SlotSync

Intelligent resource scheduling and booking management system. Book meeting rooms, labs, workspaces and equipment in 15-minute slots with a 5-minute hold-and-confirm workflow.

---

## Architecture

```
SlotSync/
├── client/          React 18 + Vite SPA
│   └── src/
│       ├── pages/   DashboardPage, ResourcesPage, ResourceDetailPage, BookingsPage, SchedulePage
│       ├── components/  BookingCard, BookingForm, Navbar, PageLayout, Toast
│       ├── hooks/   useBookings, useResources
│       └── services/api.js  (Axios, auto-injects tzOffset)
└── server/          Node 18 + Express + Mongoose
    ├── config/      mongoose.js, constants.js
    ├── models/      Resource.js, Booking.js
    ├── services/    resourceService.js, bookingService.js
    ├── controllers/ resourceController.js, bookingController.js
    ├── routes/      resources.js, bookings.js
    └── middleware/  validate.js (Joi)
```

**Database:** MongoDB Atlas (UTC timestamps, compound unique index prevents double-booking).

**Booking rules:**
- Slots are 15 minutes each.
- Minimum booking: 1 slot (15 min). Maximum: 4 hours.
- Start and end times must fall on 15-minute boundaries.
- Creating a booking places a 5-minute pending hold. The hold must be confirmed before it expires or the slot is released automatically.

---

## Prerequisites

- Node.js ≥ 18
- npm ≥ 9
- A MongoDB Atlas cluster (free tier works)

---

## Environment Variables

### `server/.env`

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<dbname>
PORT=5000
NODE_ENV=development

# Production only — comma-separated allowed frontend origins
# ALLOWED_ORIGINS=https://your-frontend.example.com
```

### `client/.env` (optional — development only)

The Vite dev server proxies `/api` to `http://localhost:5000` automatically.  
Only set `VITE_API_URL` when the frontend is deployed to a **different origin** than the backend:

```env
# VITE_API_URL=https://your-backend.example.com/api
```

---

## Installation

```bash
# 1. Clone the repo
git clone <repo-url>
cd SlotSync

# 2. Install all dependencies (root + server + client)
npm run install:all

# 3. Configure the server
cp server/.env.example server/.env
# Edit server/.env and set MONGODB_URI
```

---

## Development

Runs the Express server (port 5000) and Vite dev server (port 3000) concurrently:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Production Build

### Option A — Same-origin (Express serves the built client)

```bash
# Build the React app, then start Express in production mode
npm run build
NODE_ENV=production npm start
```

Express serves `client/dist` as static files and falls back to `index.html` for client-side routing.  
Open [http://localhost:5000](http://localhost:5000).

### Option B — Separate deployments

1. **Backend** — deploy `server/` to any Node host (Railway, Render, Fly.io, etc.).  
   Set `NODE_ENV=production`, `MONGODB_URI`, and `ALLOWED_ORIGINS` (your frontend URL).

2. **Frontend** — build and deploy `client/dist` to a static host (Vercel, Netlify, etc.).  
   Set `VITE_API_URL=https://your-backend.example.com/api` before building:
   ```bash
   VITE_API_URL=https://your-backend.example.com/api npm run build --workspace=client
   ```

---

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/resources` | List resources (`?includeInactive=true`) |
| POST | `/api/resources` | Create resource |
| GET | `/api/resources/:id` | Get resource |
| PUT | `/api/resources/:id` | Update resource |
| DELETE | `/api/resources/:id` | Deactivate resource |
| PUT | `/api/resources/:id/reactivate` | Reactivate resource |
| GET | `/api/bookings` | List bookings (`?date=YYYY-MM-DD&status=&resourceId=&tzOffset=`) |
| POST | `/api/bookings` | Create booking (returns 5-min hold) |
| GET | `/api/bookings/:id` | Get booking |
| PUT | `/api/bookings/:id/confirm` | Confirm pending hold |
| PUT | `/api/bookings/:id/cancel` | Cancel booking |
| GET | `/api/bookings/availability` | Slot availability (`?resourceId=&date=YYYY-MM-DD&tzOffset=`) |
| GET | `/api/bookings/availability/week` | 7-day availability (`?resourceId=&startDate=YYYY-MM-DD&tzOffset=`) |
| POST | `/api/bookings/release-expired` | Manually release expired holds |
| GET | `/health` | Health check |

---

## Timezone Handling

All timestamps are stored in UTC in MongoDB. The client sends its `getTimezoneOffset()` value as `tzOffset` with every availability and date-filter request. The server uses this offset to convert local midnight to UTC when querying bookings by date and when generating availability slots, so the calendar always reflects the user's local day.

---

## Completed Features

- Dashboard with live stats, today's bookings, upcoming confirmed bookings and booking summary chart
- Resource management: create, edit, deactivate, reactivate with search and type filters
- Availability calendar on resource detail page (15-min slot grid, business hours 07:00–22:00)
- Multi-slot selection and booking panel with 5-minute hold countdown
- Schedule page: week and day views with click-to-book modal
- Bookings page: tab filters (All / Pending / Confirmed / Cancelled), date filter, search
- Booking workflow: create hold → confirm → cancel with inline confirmation dialogs
- Automatic expiry of pending holds (on startup and every 5 minutes)
- Toast notifications for all actions
- Loading skeletons throughout
- Responsive layout (mobile hamburger menu)
- Production build: Express serves built React app from `client/dist`

## Known Limitations

- No authentication — any user can book or cancel any resource
- No recurring bookings
- No email/calendar notifications
- No resource-level operating hours (availability spans full local day)
- `BookingForm` component (`src/components/BookingForm.jsx`) is a legacy standalone form not used in the main UI; the booking workflow is handled inline on ResourceDetailPage and SchedulePage

---

## AI-Assisted Development Experience

This project was built using **Amazon Q Developer** (AWS IDE plugin) as the primary AI coding
assistant, as part of the Frigga Cloud Labs Software Developer Intern practical assessment.

### How AI assistance was used

Amazon Q was used in agentic-coding mode throughout the backend and frontend development. The
typical workflow was:

1. I described a requirement or problem in a prompt.
2. Amazon Q read the existing files before writing anything.
3. Amazon Q produced code, which I reviewed against the project requirements.
4. I ran the tests and build to verify the output was correct.
5. If something was wrong, I described the problem and Amazon Q revised the approach.

### Specific contributions

| Area | What Amazon Q did |
|---|---|
| Project structure | Set up npm workspaces, `concurrently` dev script, Vite proxy config |
| Database layer | `mongoose.js` connection module, `constants.js` business rules, both Mongoose schemas |
| Backend API | All controllers, services, routes, error handler, hold-release scheduler |
| Validation | Joi middleware (`validate.js`), 15-minute boundary checks, duration limits |
| Double-booking prevention | Compound unique index on `{ resourceId, slots }`, later refined to a partial index |
| Bug fix | Changed plain unique index to partial unique index so cancelled bookings do not block rebooking |
| Frontend pages | Dashboard, Resources, ResourceDetail (availability calendar), Bookings, Schedule |
| Security cleanup | Removed real credentials from tracked `server/.env.example`, hardened `.gitignore` |
| Tests | All 26 test cases in `server/tests/api.test.js` |

### What I decided and directed

- The project concept, business rules (15-min slots, 5-min holds, 4-hour max), and data model
  design.
- The overall MERN architecture and layered backend structure.
- Setting up MongoDB Atlas and creating the database user.
- Reviewing every file produced and deciding whether it met the requirements.
- Identifying the credential exposure issue and requesting the security cleanup.
- Understanding the partial index explanation and approving the fix.

### Honest assessment

Amazon Q wrote the majority of the application code. My role was to define requirements, review
output, run verification steps, and make decisions when the AI offered options. This is a
genuine reflection of how AI-assisted development works in practice — the developer remains
responsible for understanding, directing, and verifying the work.

Full activity records are in [`docs/CODE0_ACTIVITY_LOG.md`](docs/CODE0_ACTIVITY_LOG.md).
