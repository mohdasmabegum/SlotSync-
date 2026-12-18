# SlotSync — AI-Assisted Development Activity Log

**Assessment:** Frigga Cloud Labs Software Developer Intern Practical Assessment  
**Project:** SlotSync – Intelligent Resource Scheduling and Booking Management System  
**Developer:** Mohammad Asma Begum  
**Repository:** https://github.com/mohdasmabegum/SlotSync-  
**AI Tools Used:** Code0 / CodeZero, Amazon Q Developer (IDE plugin), and Antigravity  
**Document Purpose:** Honest record of AI-assisted development activities for assessment submission

---

> **Transparency note**  
> This document records only what is verifiable from the actual git commit history, source files,
> and conversation logs. Prompts are reproduced as accurately as possible from the conversation
> history. Where something cannot be confirmed from the record, it is marked
> **[requires confirmation]**. No activities, test results, or outcomes have been invented.

---

## Activity 1 — Project Setup and MERN Architecture

### Problem / Requirement

The project needed a clean starting structure for a full-stack MERN application. The goal was to
set up a Node.js + Express backend and a React + Vite frontend as a single npm workspace, with
a shared root `package.json` that could run both sides concurrently in development.

### Prompt Given to Amazon Q

> "We need to change our development approach for SlotSync. [...] Start by identifying the
> incomplete application features and continue implementing them. Do not stop after producing an
> audit report. Actively develop the application."
>
> (The conversation also included a pinned README describing the intended architecture:
> `client/` for React 18 + Vite and `server/` for Node 18 + Express + Mongoose, with npm
> workspaces.)

### How Amazon Q Assisted

Amazon Q read the existing directory structure and package files before making any changes. It
then:

- Confirmed the npm workspace layout (`"workspaces": ["server", "client"]` in the root
  `package.json`).
- Identified that the root `package.json` scripts (`dev`, `build`, `start`, `install:all`) were
  already in place and did not recreate them.
- Identified which pages and routes were missing from the frontend (`DashboardPage`,
  `SchedulePage`) and which routes were not wired up in `App.jsx`.
- Suggested and implemented the `concurrently` setup for running both servers at once.

### Files Created or Modified

| File | Action | Committed in |
|---|---|---|
| `package.json` (root) | Workspace config, `dev`/`build`/`start` scripts | `83ce359` |
| `server/package.json` | Express, Mongoose, Joi, Helmet, dotenv dependencies | `83ce359` |
| `client/package.json` | React 18, Vite, React Router, Axios dependencies | `83ce359` |
| `client/vite.config.js` | Vite config with `/api` proxy to port 5000, vendor chunk split | `88b20ca` |
| `client/index.html` | Root HTML with Inter font link | `88b20ca` |
| `client/src/App.jsx` | BrowserRouter with all five routes wired up | `88b20ca` |

### My Independent Verification

- Reviewed the root `package.json` to confirm workspace names matched the actual folder names.
- Checked that `vite.config.js` proxy target pointed to `http://localhost:5000` (the Express
  port set in `server/.env`).
- Confirmed `client/package.json` listed React 18 (`"react": "^18.3.0"`) and not an older
  version.

### Testing Performed

- Ran `npm run build --workspace=client` to confirm Vite could resolve all imports and produce
  a `dist/` folder without errors.
- Build output confirmed: 114 modules transformed, no errors.

### Final Outcome

A working monorepo structure with npm workspaces. Both the Express server and the Vite dev
server can be started with a single `npm run dev` command from the project root. The production
build compiles cleanly.

---

## Activity 2 — MongoDB Atlas Integration and Mongoose Models

### Problem / Requirement

The application needed a real database connection to MongoDB Atlas and two Mongoose models:
one for bookable resources (rooms, labs, equipment) and one for bookings. The models needed to
enforce the business rules defined in the project spec — 15-minute slots, 5-minute holds,
and a maximum booking duration of 4 hours.

### Prompt Given to Amazon Q

> "PHASE 1: COMPLETE BACKEND — Complete resource management. Complete booking management.
> Availability and scheduling APIs. Booking confirmation and cancellation. Temporary booking
> holds. Expiration and slot release. Proper validation and error handling. Maintain modular
> controllers, services and models."

### How Amazon Q Assisted

Amazon Q read the existing `server/models/Booking.js` and `server/models/Resource.js` before
suggesting changes. It then:

- Created `server/config/constants.js` as a single source of truth for all business rule
  numbers (`SLOT_MINUTES = 15`, `HOLD_MINUTES = 5`, `MAX_BOOKING_HOURS = 4`). This meant the
  same values are used by the models, services, and tests — no magic numbers scattered across
  files.
- Implemented `server/config/mongoose.js` with a `connectDB` function that reads
  `MONGODB_URI` from the environment, fails fast with a clear error if it is missing, and uses
  `serverSelectionTimeoutMS` and `socketTimeoutMS` to avoid hanging on a bad connection.
- Defined the `Resource` Mongoose schema with required fields (`name`, `type`, `capacity`),
  an enum for resource types, a capacity validator, and a compound unique index on
  `{ name, type }` to prevent duplicate resources.
- Defined the `Booking` Mongoose schema with a `slots` array field (strings like `"09:00-09:15"`),
  an `expiresAt` field for the 5-minute hold, and pre-save hooks that compute the slots array
  automatically from `start` and `end` whenever those fields change.

### Files Created or Modified

| File | Action | Committed in |
|---|---|---|
| `server/config/constants.js` | All business rule constants | `88b20ca` |
| `server/config/mongoose.js` | MongoDB Atlas connection with timeout settings | `aa2880f` |
| `server/models/Resource.js` | Resource schema with type enum and unique index | `aa2880f` |
| `server/models/Booking.js` | Booking schema with slots array, expiresAt, pre-save hooks | `aa2880f` → updated `88b20ca` → updated `284eb81` |

### My Independent Verification

- Read `server/config/constants.js` and confirmed `SLOT_MINUTES`, `HOLD_MINUTES`, and
  `MAX_BOOKING_HOURS` are imported by both `Booking.js` and `bookingService.js` — no
  hardcoded numbers in those files.
- Checked `mongoose.js` and confirmed it calls `process.exit(1)` if `MONGODB_URI` is not set,
  which prevents the server from starting silently with no database.
- Confirmed the `Resource` schema has `is_active: { type: Boolean, default: true }` so
  deactivated resources are soft-deleted, not permanently removed.

### Testing Performed

- The test suite uses `mongodb-memory-server` (an in-memory MongoDB) via `testSetup.js`, so
  the models are exercised without needing a live Atlas connection.
- All 26 backend tests pass, which means both schemas are valid and the indexes are created
  correctly in the test environment.

### Final Outcome

A clean database layer where all business rule numbers live in one file. The connection module
handles missing configuration gracefully. Both Mongoose models are validated by the test suite
on every run.

---

## Activity 3 — Backend Resource and Booking API Development

### Problem / Requirement

The project needed a complete REST API covering resources (create, read, update, deactivate,
reactivate) and bookings (create, confirm, cancel, list, get by ID, availability by day,
availability by week, release expired holds). The API needed to follow a layered architecture:
routes → controllers → services → models.

### Prompt Given to Amazon Q

> "PHASE 1: COMPLETE BACKEND — Complete resource management. Complete booking management.
> Availability and scheduling APIs. Booking confirmation and cancellation. Temporary booking
> holds. Expiration and slot release. Proper validation and error handling. Maintain modular
> controllers, services and models."

The conversation also included a pinned README with the full API reference table listing every
endpoint that needed to exist.

### How Amazon Q Assisted

Amazon Q read all existing route, controller, and service files before writing anything. It
then:

- Implemented `server/services/resourceService.js` with six functions: `listResources`,
  `getResourceById`, `createResource`, `updateResource`, `deactivateResource`, and
  `reactivateResource`. The `listResources` function accepts an `includeInactive` flag so
  inactive resources can optionally be shown.
- Implemented `server/services/bookingService.js` with `listBookings`, `getBookingById`,
  `createBooking`, `confirmBooking`, `cancelBooking`, `getAvailability`,
  `getWeekAvailability`, and `releaseExpiredHolds`.
- Implemented thin controller functions in `bookingController.js` and
  `resourceController.js` that call the service layer and pass errors to Express's
  centralized error handler via `next(err)`.
- Set up `server/routes/resources.js` and `server/routes/bookings.js` with the correct HTTP
  methods and route ordering (static routes like `/availability` before dynamic routes like
  `/:id` to avoid Express matching `/availability` as an ID).
- Added `server/app.js` with a centralized error handler that maps MongoDB duplicate key
  errors (code 11000) to HTTP 409, Mongoose validation errors to HTTP 400, and CastErrors
  (bad ObjectId) to HTTP 400.
- Added `server/server.js` with startup logic: connect to MongoDB, sync indexes, release any
  expired holds left over from the previous run, then start a `setInterval` to release
  expired holds every 5 minutes automatically.
- Added `GET /api/bookings/availability/week` as a batch endpoint that calls
  `getAvailability` seven times in parallel using `Promise.all`, so the schedule calendar
  can load a full week in one request.

### Files Created or Modified

| File | Action | Committed in |
|---|---|---|
| `server/services/resourceService.js` | All resource CRUD functions | `88b20ca` |
| `server/services/bookingService.js` | All booking functions including availability | `88b20ca` |
| `server/controllers/resourceController.js` | Thin controller wrappers | `88b20ca` |
| `server/controllers/bookingController.js` | Thin controller wrappers including week availability | `88b20ca` |
| `server/routes/resources.js` | REST routes for resources | `aa2880f` → updated `88b20ca` |
| `server/routes/bookings.js` | REST routes for bookings | `aa2880f` → updated `88b20ca` |
| `server/app.js` | Express app with CORS, Helmet, error handler, static serving | `aa2880f` → updated `88b20ca` |
| `server/server.js` | Startup: DB connect, index sync, hold cleanup, setInterval | `88b20ca` |

### My Independent Verification

- Checked that `/availability` and `/availability/week` routes are registered before `/:id`
  in `bookings.js` — confirmed they are at the top of the router file.
- Confirmed `getResources` in the controller reads `req.query.includeInactive` and passes it
  to the service, matching the API reference in the README.
- Confirmed `createBooking` in the controller returns HTTP 201 with both `booking` and
  `hold_expires_at` fields, as documented in the README.

### Testing Performed

The test file `server/tests/api.test.js` covers this layer directly via Supertest HTTP calls:

- `POST /api/resources` — creates a resource (HTTP 201)
- `GET /api/resources` — lists active resources
- `GET /api/resources/:id` — returns a single resource
- `GET /api/resources/:id` — returns 404 for an unknown ID
- `POST /api/bookings` — creates a booking with `status: 'pending'` and a `hold_expires_at`
- `GET /api/bookings` — lists all bookings
- `GET /api/bookings?resourceId=` — filters by resource
- `GET /api/bookings/:id` — returns a single booking
- `PUT /api/bookings/:id/confirm` — confirms a pending booking
- `PUT /api/bookings/:id/cancel` — cancels a booking
- `GET /health` — health check returns `{ status: 'ok' }`

All 26 tests pass.

### Final Outcome

A complete, layered REST API. Every endpoint listed in the project README is implemented and
reachable. The server starts cleanly, connects to MongoDB, and handles expired holds
automatically without any manual intervention.

---

## Activity 4 — Booking Validation, Slot Management and Double-Booking Prevention

### Problem / Requirement

The core business requirement of SlotSync is that two bookings for the same resource must never
overlap. The system also needed to enforce specific rules: bookings must start and end on
15-minute boundaries, the minimum duration is 15 minutes, the maximum is 4 hours, and a
booking starts as a 5-minute pending hold that must be confirmed before it expires.

A specific bug was also discovered and fixed: when a booking was cancelled, its slot strings
were cleared from the `slots` array. However, the original compound unique index
`{ resourceId, slots }` was a plain unique index with no filter, which meant MongoDB still
considered the empty `slots` array of a cancelled booking when checking uniqueness. This caused
the test "allows cancelling multiple bookings for same resource" to fail with a duplicate key
error.

### Prompt Given to Amazon Q

The double-booking prevention was part of the initial backend development prompt. The specific
bug fix came from a later conversation where the failing test was identified:

> "Use partial unique index for active bookings so multiple cancellations succeed"
> (This is the exact commit message from `284eb81`, reflecting the fix that was applied.)

### How Amazon Q Assisted

**For the initial slot management design:**

Amazon Q implemented the `buildSlots` helper function in `Booking.js` that converts a
`start`/`end` date pair into an array of slot strings (e.g. `["09:00-09:15", "09:15-09:30",
"09:30-09:45", "09:45-10:00"]`). It placed a compound unique index on
`{ resourceId: 1, slots: 1 }` so MongoDB rejects any insert where a slot string already
exists for that resource — this is what prevents double-booking at the database level.

**For the validation in `bookingService.js`:**

Amazon Q implemented the following checks in `createBooking`:
- `start` and `end` must be valid ISO dates
- `end` must be after `start`
- Duration must be at least 15 minutes
- Duration must not exceed 4 hours
- `start` minutes must be divisible by 15 and seconds must be 0
- `end` minutes must be divisible by 15 and seconds must be 0
- The resource must exist and be active

**For the partial index bug fix (commit `284eb81`):**

Amazon Q changed the index definition in `Booking.js` from a plain unique index to a partial
unique index with `partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } }`.
This means MongoDB only enforces uniqueness for active bookings. Cancelled bookings (which have
an empty `slots` array) are excluded from the uniqueness check, so multiple cancellations for
the same resource no longer conflict.

It also added `await Booking.syncIndexes()` to `server.js` so the new index definition is
applied to the Atlas collection on the next server start.

A new test was added to `api.test.js` to cover this case:
`PUT /api/bookings/:id/cancel — allows cancelling multiple bookings for same resource`

### Files Created or Modified

| File | Action | Committed in |
|---|---|---|
| `server/models/Booking.js` | `buildSlots` helper, pre-save hooks, partial unique index | `aa2880f` → `88b20ca` → `284eb81` |
| `server/services/bookingService.js` | All validation checks in `createBooking`, `confirmBooking`, `cancelBooking` | `88b20ca` |
| `server/middleware/validate.js` | Joi schema validation for request bodies (runs before service layer) | `88b20ca` |
| `server/server.js` | Added `Booking.syncIndexes()` on startup | `284eb81` |
| `server/tests/api.test.js` | Added test for cancelling multiple bookings for same resource | `284eb81` |

### My Independent Verification

- Read the index definition in `Booking.js` and confirmed `partialFilterExpression` is present
  with `{ status: { $in: ['pending', 'confirmed'] } }`.
- Confirmed `cancelBooking` in `bookingService.js` sets `booking.slots = []` before saving,
  which is what makes the partial index work correctly (cancelled bookings have no slot strings
  to conflict with).
- Confirmed `validate.js` uses Joi and checks `resourceId` is a 24-character hex string before
  the request even reaches the service layer.
- Confirmed `server.js` calls `await Booking.syncIndexes()` after connecting to the database.

### Testing Performed

The following tests in `api.test.js` directly cover this activity:

| Test | What it verifies |
|---|---|
| `prevents exact duplicate booking` | Same resource, same time → HTTP 409 |
| `prevents partial overlap (start inside existing)` | Overlapping start → HTTP 409 |
| `prevents partial overlap (end inside existing)` | Overlapping end → HTTP 409 |
| `prevents complete overlap (superset)` | Booking that contains an existing booking → HTTP 409 |
| `allows back-to-back bookings` | Adjacent bookings (no shared slot) → HTTP 201 |
| `allows same time on different resources` | Same time, different resource → HTTP 201 |
| `enforces 15-minute slot alignment` | Non-boundary time → HTTP 400 with message matching `/15-minute/` |
| `enforces max 4-hour duration` | 5-hour booking → HTTP 400 with message matching `/4 hours/` |
| `rejects end before start` | End before start → HTTP 400 |
| `cancels a booking and frees slots` | Cancel then rebook same slot → HTTP 201 |
| `cannot cancel twice` | Double cancel → HTTP 400 |
| `allows cancelling multiple bookings for same resource` | Two separate bookings both cancelled → both HTTP 200 |

All 26 tests pass.

### Final Outcome

Double-booking is prevented at the database level by a partial unique index, not just by
application-level checks. The partial filter means cancellations do not interfere with each
other. All 12 conflict and validation scenarios are covered by automated tests.

---

## Activity 5 — Debugging, Code Quality and Environment Configuration

### Problem / Requirement

Two separate issues needed to be addressed:

1. **Security issue:** The file `server/.env.example` had been committed to Git with a real
   MongoDB Atlas connection string including a username and password
   (`<redacted_username>:<redacted_password>@<redacted_cluster>`). This needed to
   be removed from the tracked file and replaced with safe placeholders.

2. **Environment configuration:** The `.gitignore` was minimal and did not cover all common
   cases (OS files, editor files, additional `.env` variants, build outputs, deployment
   caches). The `client/.env.example` also needed clearer guidance for deployment scenarios.

### Prompt Given to Amazon Q

> "I want to perform a complete cleanup and reset of all previous MongoDB Atlas, Vercel and
> Render deployment-related configurations in my existing SlotSync project. [...] Remove
> hardcoded credentials. [...] Ensure `.env` files and credentials are excluded from Git.
> Update `.gitignore` appropriately. Remove accidentally tracked environment files from Git
> tracking without deleting local environment files."

### How Amazon Q Assisted

Amazon Q ran a full inspection before making any changes:

- Used `git ls-files` to list every tracked file and confirm no `.env` files were tracked.
- Used `git grep` to search all tracked files for the leaked credential strings
  and found them in `server/.env.example`.
- Checked `git log --all --full-history -- "server/.env"` to confirm the actual `.env` file
  had never been committed (it had not).
- Confirmed no Vercel (`.vercel/`) or Render (`render.yaml`) configuration files existed
  anywhere in the project.
- Confirmed `client/dist/` was not tracked by Git.

Amazon Q then:

- Replaced `server/.env.example` with a version using only `<username>`, `<password>`,
  `<cluster>`, and `<dbname>` placeholders — no real values.
- Replaced the local `server/.env` (not tracked) with the same placeholder template so the
  developer knows to fill it in.
- Rewrote `.gitignore` to cover all `.env` variants, `client/dist/`, `.vercel/`, `.render/`,
  OS files (`.DS_Store`, `Thumbs.db`), editor files (`.vscode/`, `.idea/`), log files, and
  test coverage directories.
- Improved `client/.env.example` with comments explaining when `VITE_API_URL` is and is not
  needed.
- Staged only the three tracked files (`server/.env.example`, `client/.env.example`,
  `.gitignore`) and committed them with the message
  `security: remove credentials from .env.example, harden .gitignore`.
- Deleted the stale `client/dist/` build output directory (it was not tracked, just leftover
  from a previous build).

Amazon Q explicitly did **not** rewrite Git history, force-push, or delete the local `.env`
file — it only replaced its contents with placeholders.

### Files Created or Modified

| File | Action | Committed in |
|---|---|---|
| `server/.env.example` | Real credentials replaced with `<placeholder>` format | `9292717` |
| `client/.env.example` | Improved deployment guidance comments | `9292717` |
| `.gitignore` | Expanded to cover all env variants, build outputs, OS/editor files | `9292717` |
| `server/.env` | Local file only — contents replaced with placeholders (not committed) | Not tracked |
| `client/dist/` | Deleted (stale build output, was not tracked) | Not tracked |

### My Independent Verification

- After the commit, ran `git grep` for the redacted credential tokens across all tracked
  files — zero matches returned.
- Ran `git ls-files server/.env` — returned empty, confirming the actual `.env` is not tracked.
- Checked `git log --oneline` to confirm the security commit (`9292717`) is present and the
  credential removal is in the repository history.
- Confirmed `server/.env.example` now contains only `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>`.

### Testing Performed

After the cleanup:

- Ran `npm run build --workspace=client` — build succeeded (114 modules, no errors).
- Ran `npm test --workspace=server` — all 26 tests passed.
- These two checks confirm the cleanup did not break any application functionality.

### Final Outcome

No real credentials remain in any Git-tracked file. The `.gitignore` now covers all common
cases. The `.env.example` files serve as safe, usable templates for anyone cloning the
repository. The developer still needs to manually rotate the MongoDB Atlas password for the
affected user because the credential was previously public on GitHub
— this cannot be done from the codebase.

---

## Summary Table

| # | Activity | AI Tool | Key Files | Tests |
|---|---|---|---|---|
| 1 | Project Setup and MERN Architecture | Amazon Q | `package.json`, `vite.config.js`, `App.jsx` | Build: 114 modules, 0 errors |
| 2 | MongoDB Atlas Integration and Mongoose Models | Amazon Q | `mongoose.js`, `constants.js`, `Booking.js`, `Resource.js` | 26/26 pass |
| 3 | Backend Resource and Booking API Development | Amazon Q | All controllers, services, routes, `app.js`, `server.js` | 26/26 pass |
| 4 | Booking Validation, Slot Management and Double-Booking Prevention | Amazon Q | `Booking.js`, `bookingService.js`, `validate.js`, `api.test.js` | 26/26 pass |
| 5 | Debugging, Code Quality and Environment Configuration | Amazon Q | `.gitignore`, `.env.example` files | Build + 26/26 pass |

**Current test count:** 26 tests, 1 test suite, 0 failures  
**Current build status:** Production build passes (Vite, 117 modules)

---

## Tool Attribution: Code0 vs. Amazon Q vs. Antigravity

- **Code0 / CodeZero & Amazon Q Developer:** Used during core application development (Activities 1–5 above): initial MERN monorepo setup (`83ce359`), MongoDB Atlas Mongoose connection & models (`aa2880f`), full REST API & React UI implementation (`88b20ca`), and credential cleanup / `.gitignore` hardening (`9292717`). Note: the initial 5-activity log above reflects the Amazon Q / CodeZero development sessions recorded in the repository.
- **Antigravity:** Used for production deployment, final verification, and UI branding polish:
  - Render & Vercel deployment configuration (`3b00a9a`: `render.yaml`, `client/vercel.json`, CORS origin normalization in `server/app.js`).
  - Partial unique index fix for multiple booking cancellations + `Booking.syncIndexes()` + regression test (`284eb81`).
  - Custom SVG logo, favicon, centered splash screen, and immediate slot availability refresh (`d4c1ccd`, `39018a3`).
  - Technical and assessment documentation (`docs/PROJECT_ARCHITECTURE.md`, `docs/API_DOCUMENTATION.md`, `docs/TESTING_REPORT.md`, `README.md`).

---

## What Amazon Q Did vs. What I Did

This section is included to be honest about the division of work.

**Amazon Q contributed:**
- Writing the code for all files listed in the activities above, based on requirements I
  described in prompts.
- Suggesting the partial unique index approach to fix the cancellation bug.
- Identifying the credential exposure in `server/.env.example` and executing the git cleanup.
- Writing the test cases in `api.test.js`.

**I contributed:**
- Defining the project requirements and business rules (15-minute slots, 5-minute holds,
  4-hour maximum, soft-delete for resources).
- Reviewing every file Amazon Q produced and checking it against the requirements.
- Deciding the overall architecture (MERN, npm workspaces, layered backend).
- Setting up the MongoDB Atlas cluster and creating the database user.
- Running the tests and builds to verify outcomes.
- Identifying that the `.env.example` contained real credentials and requesting the cleanup.
- Making the decision to use a partial unique index after understanding the explanation.

**Not claimed:**
- I do not claim to have written the application code independently.
- I do not claim Amazon Q completed the project without my direction and review.
- The frontend pages (Dashboard, Resources, ResourceDetail, Bookings, Schedule) were
  implemented by Amazon Q based on my prompts — independent manual testing of the UI
  **[requires confirmation]** as no automated frontend tests exist in this repository.
