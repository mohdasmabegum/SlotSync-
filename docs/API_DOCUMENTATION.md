# SlotSync — API Documentation

**Base URL (Production):** `https://slotsync-e1b3.onrender.com`  
**Base URL (Local Development):** `http://localhost:5000` (proxied via Vite at `/api`)  
**Content-Type:** `application/json`

---

## 1. Health Check

### `GET /health`
Verifies that the Express server is running.

- **Response (`200 OK`):**
  ```json
  { "status": "ok" }
  ```

---

## 2. Resources API (`/api/resources`)

### `GET /api/resources`
Lists resources sorted alphabetically by `name`.

- **Query Parameters:**
  - `includeInactive` (optional, `"true"` to include deactivated resources; defaults to active only).
- **Response (`200 OK`):** Array of Resource objects.

### `GET /api/resources/:id`
Retrieves a single resource by MongoDB ObjectId.

- **Response (`200 OK`):** Resource object.
- **Errors:** `400 Invalid ID format`, `404 Resource not found`.

### `POST /api/resources`
Creates a new bookable resource.

- **Request Body (Joi validated):**
  ```json
  {
    "name": "Conference Room Alpha",
    "type": "meeting_room",
    "capacity": 10,
    "description": "Main meeting room"
  }
  ```
  - `type` must be one of: `meeting_room`, `lab`, `workspace`, `equipment`, `other`.
  - `capacity` must be an integer `>= 1`.
- **Response (`201 Created`):** Created Resource object.
- **Errors:** `400 Validation failed`, `409 Conflict` (duplicate `name` + `type`).

### `PUT /api/resources/:id`
Updates an existing resource (same Joi validation as `POST`).

- **Response (`200 OK`):** Updated Resource object.
- **Errors:** `400 Validation failed`, `404 Resource not found`.

### `DELETE /api/resources/:id`
Soft-deactivates a resource (`is_active: false`).

- **Response (`200 OK`):** Updated Resource object.
- **Errors:** `404 Resource not found`.

### `PUT /api/resources/:id/reactivate`
Reactivates a deactivated resource (`is_active: true`).

- **Response (`200 OK`):** Updated Resource object.
- **Errors:** `404 Resource not found`.

---

## 3. Bookings & Availability API (`/api/bookings`)

### `GET /api/bookings/availability`
Returns all 15-minute slots for a resource on a given local date, after automatically releasing expired pending holds.

- **Query Parameters:**
  - `resourceId` (required) — Resource ObjectId
  - `date` (required) — `YYYY-MM-DD`
  - `tzOffset` (optional, default `0`) — `new Date().getTimezoneOffset()` in minutes
- **Response (`200 OK`):**
  ```json
  {
    "resource": { "_id": "...", "name": "Conference Room Alpha", "type": "meeting_room", "capacity": 10 },
    "date": "2026-12-18",
    "slots": [
      {
        "slot": "09:00-09:15",
        "startUTC": "2026-12-18T09:00:00.000Z",
        "endUTC": "2026-12-18T09:15:00.000Z",
        "available": true
      }
    ]
  }
  ```
- **Errors:** `400 resourceId and date query params are required`, `400 Invalid date`, `404 Resource not found or inactive`.

### `GET /api/bookings/availability/week`
Returns 7 consecutive days of availability starting from `startDate`.

- **Query Parameters:**
  - `resourceId` (required)
  - `startDate` (required) — `YYYY-MM-DD`
  - `tzOffset` (optional, default `0`)
- **Response (`200 OK`):** Array of 7 daily availability objects.

### `GET /api/bookings`
Lists bookings populated with `resourceId` (`name`, `type`, `capacity`), sorted by `start` ascending.

- **Query Parameters (all optional):** `resourceId`, `status` (`pending` | `confirmed` | `cancelled`), `date` (`YYYY-MM-DD`), `tzOffset`.
- **Response (`200 OK`):** Array of Booking objects.

### `GET /api/bookings/:id`
Retrieves a single booking by ID, populated with resource summary.

- **Response (`200 OK`):** Booking object.
- **Errors:** `400 Invalid ID format`, `404 Booking not found`.

### `POST /api/bookings`
Creates a new booking in `pending` status with a 5-minute temporary hold (`expiresAt`).

- **Request Body (Joi validated):**
  ```json
  {
    "resourceId": "6b24cf7d19d08c41690cfcc8",
    "userName": "Alice Smith",
    "start": "2026-12-18T09:00:00.000Z",
    "end": "2026-12-18T09:30:00.000Z"
  }
  ```
- **Validation Rules:**
  - `start` and `end` must be valid ISO-8601 dates, `end > start`, aligned to 15-minute boundaries (`:00`, `:15`, `:30`, `:45` with `:00` seconds).
  - Duration: minimum 15 minutes, maximum 4 hours (`240` minutes).
  - Resource must exist and have `is_active: true`.
- **Response (`201 Created`):**
  ```json
  {
    "booking": { "...": "..." },
    "hold_expires_at": "2026-12-18T09:05:00.000Z",
    "message": "Booking created with 5-minute temporary hold"
  }
  ```
- **Errors:** `400 Validation failed` / rule violation, `404 Resource not found or inactive`, `409 Booking conflict — this slot is already booked`.

### `PUT /api/bookings/:id/confirm`
Confirms a `pending` booking before its 5-minute hold expires.

- **Response (`200 OK`):** Updated Booking object (`status: "confirmed"`).
- **Errors:** `400 Cannot confirm a cancelled booking` / `Booking is already confirmed`, `404 Booking not found`, `410 Hold has expired — please create a new booking`.

### `PUT /api/bookings/:id/cancel`
Cancels a `pending` or `confirmed` booking and clears its `slots` array so the time slots are immediately freed.

- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "booking": { "...": "...", "status": "cancelled", "slots": [] }
  }
  ```
- **Errors:** `400 Booking is already cancelled`, `404 Booking not found`.

### `POST /api/bookings/release-expired`
Manually triggers cleanup of expired `pending` holds.

- **Response (`200 OK`):** `{ "released": <count> }`.
