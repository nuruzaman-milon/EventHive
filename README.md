# EventHive API

Backend for an event and ticket booking platform. Organizers publish events with a fixed
seat inventory; attendees browse, search, book tickets and cancel their own bookings.
Seat counts and prices are maintained by the server, never trusted from the client.

Built with Node.js, TypeScript (strict), Express 5 and PostgreSQL using the native `pg`
driver with parameterized raw SQL. No ORM.

## Links

| | |
| :--- | :--- |
| **Live API** | https://eventhive-one-omega.vercel.app |
| **Interview video** | `<!-- paste your Google Drive link here -->` |
| **Repository** | https://github.com/nuruzaman-milon/EventHive |

## Tech stack

| Concern | Choice |
| :--- | :--- |
| Runtime | Node.js 24 LTS |
| Language | TypeScript, `strict: true` |
| Framework | Express 5 |
| Database | PostgreSQL via `pg` (`Pool`), raw parameterized SQL |
| Auth | `jsonwebtoken` (HS256), payload `{ id, role }` |
| Passwords | `bcryptjs`, 10 salt rounds |
| Validation | Zod 4 through a reusable `validateRequest` middleware |
| Modules | ESM (`"type": "module"`), `tsx` in development, bundled with `tsup` for production |

## Architecture

Feature-based modules, each with its own layers, so a request always travels the same path:

```
route  ->  controller  ->  service  ->  PostgreSQL
```

- **route** declares the path, attaches auth and validation middleware.
- **controller** reads the request, calls the service, formats the response. No business rules.
- **service** owns the business rules, writes the SQL, and decides which HTTP status a
  failure deserves.

```text
src/
├── app.ts                      Express app, middleware order, route mounting
├── server.ts                   Calls initDB(), then starts listening
├── config/
│   └── index.ts                Reads .env into a single config object
├── db/
│   └── index.ts                Shared pg Pool + initDB() that creates the tables
├── middleware/
│   ├── auth.ts                 JWT verification + role based access control
│   ├── validateRequest.ts      Zod validation for the request body
│   ├── globalErrorHandler.ts   Centralized error handler
│   └── index.d.ts              Adds `user` to Express's Request type
├── types/
│   └── index.ts                Role / USER_ROLE, BookingStatus / BOOKING_STATUS
├── utils/
│   ├── AppError.ts             Error carrying an HTTP status code
│   └── sendResponse.ts         Builds the success envelope
└── modules/
    ├── auth/                   signup, login
    ├── event/                  create, list/search, detail, update, delete
    └── booking/                book, history, cancel
```

Every module holds its own `*.route.ts`, `*.controller.ts`, `*.service.ts`,
`*.interface.ts` and `*.validation.ts`.

## Getting started

### Prerequisites

- Node.js 22.x or 24.x
- A PostgreSQL database (local, or hosted on NeonDB / Supabase / Aiven)

### 1. Install

```bash
npm install
```

### 2. Configure

Copy `.env.example` to `.env` and fill it in:

```bash
cp .env.example .env
```

```env
DATABASE_URL=postgresql://user:password@host:5432/eventhive?sslmode=require
JWT_SECRET=replace_this_with_a_long_random_secret
JWT_EXPIRES_IN=7d
PORT=5000
```

`DATABASE_URL` is the only value with no sensible default. SSL is enabled automatically
unless the host is `localhost` or `127.0.0.1`, which is what hosted Postgres requires.

### 3. Run

```bash
npm run dev      # watch mode on http://localhost:5000
```

`initDB()` runs on every boot and creates the three tables with
`CREATE TABLE IF NOT EXISTS`, so there is no separate migration step.

### Scripts

| Script | Purpose |
| :--- | :--- |
| `npm run dev` | Start in watch mode via `tsx` |
| `npm start` | Run the built server (`node dist/server.js`) |
| `npm run build` | Bundle `src/server.ts` into `dist/` with `tsup` |
| `npm run typecheck` | `tsc --noEmit` |

## Database schema

### `users`

| Column | Type | Rules |
| :--- | :--- | :--- |
| `id` | `SERIAL` | Primary key |
| `name` | `VARCHAR(100)` | Not null |
| `email` | `VARCHAR(255)` | Not null, unique |
| `password` | `VARCHAR(255)` | Not null, bcrypt hash, never returned |
| `role` | `VARCHAR(20)` | Not null, default `attendee`, must be `attendee` or `organizer` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | Not null, default `NOW()` |

### `events`

| Column | Type | Rules |
| :--- | :--- | :--- |
| `id` | `SERIAL` | Primary key |
| `title` | `VARCHAR(255)` | Not null |
| `description` | `TEXT` | Not null |
| `category` | `VARCHAR(100)` | Not null |
| `date` | `TIMESTAMPTZ` | Not null |
| `location` | `VARCHAR(255)` | Not null |
| `total_seats` | `INTEGER` | Not null, `CHECK (total_seats > 0)` |
| `available_seats` | `INTEGER` | Not null, `CHECK (>= 0 AND <= total_seats)` |
| `price` | `NUMERIC(10,2)` | Not null, `CHECK (price >= 0)` |
| `organizer_id` | `INTEGER` | Not null, FK to `users(id)` `ON DELETE CASCADE` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | Not null, default `NOW()` |

### `bookings`

| Column | Type | Rules |
| :--- | :--- | :--- |
| `id` | `SERIAL` | Primary key |
| `event_id` | `INTEGER` | Not null, FK to `events(id)` `ON DELETE CASCADE` |
| `attendee_id` | `INTEGER` | Not null, FK to `users(id)` `ON DELETE CASCADE` |
| `tickets_booked` | `INTEGER` | Not null, `CHECK (tickets_booked > 0)` |
| `total_price` | `NUMERIC(10,2)` | Not null, computed as `tickets_booked * event.price` |
| `status` | `VARCHAR(20)` | Not null, default `confirmed`, must be `confirmed` or `cancelled` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | Not null, default `NOW()` |

`price` and `total_price` are `NUMERIC`, so the driver returns them as **strings**
(`"1500.00"`). That is deliberate: it keeps money exact instead of passing it through a
JavaScript float.

## Conventions

**Success**

```json
{ "success": true, "message": "Operation description", "data": {} }
```

**Failure**

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

`errors` is present for validation failures and omitted for business-rule failures, which
carry their explanation in `message`. Stack traces and raw SQL errors are never returned.

**Authentication** — protected endpoints read the token from the `Authorization` header.
Both forms are accepted:

```
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

**Status codes**

| Code | Meaning |
| :--- | :--- |
| `200` | Successful `GET`, `PATCH`, `DELETE` |
| `201` | Resource created |
| `400` | Validation failure, insufficient seats, event already passed, `total_seats` below tickets sold, delete blocked by confirmed bookings |
| `401` | Missing, malformed, expired or invalid token |
| `403` | Wrong role, organizer booking their own event, or touching another user's resource |
| `404` | Event, booking or user does not exist |
| `409` | Duplicate email, or cancelling an already cancelled booking |
| `500` | Unexpected server or database failure |

For endpoints with an `:id`, existence is checked **before** ownership, so a missing
resource answers `404` rather than `403`.

---

## API

Base URL: `/api/v1`

### 1. `POST /auth/signup`

Public. `role` is optional and defaults to `attendee`.

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

`201 Created`

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

Errors: `400` validation · `409` email already registered

### 2. `POST /auth/login`

Public.

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

`200 OK`

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

Errors: `400` validation · `401` invalid email or password (one message for both, so the
response never reveals which accounts exist)

### 3. `POST /events`

Protected, `organizer` only. `organizer_id` is taken from the token and ignored if sent in
the body. `available_seats` is initialized to `total_seats`.

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

`201 Created`

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: `400` validation · `401` · `403` caller is not an organizer

### 4. `GET /events`

Public. Optional `?search=` does a case-insensitive partial match (`ILIKE`) on `title` or
`description`. Without it, every event is returned newest first. No match returns
`200` with `"data": []`.

`200 OK` — `data` is an array of event objects in the shape shown above.

```json
{ "success": true, "message": "Events retrieved successfully", "data": [] }
```

### 5. `GET /events/:id`

Public. Adds the nested `organizer` (via SQL `JOIN`), which never includes the hash.

`200 OK`

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com" },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: `400` invalid id · `404` event not found

### 6. `PATCH /events/:id`

Protected, owner only. Updatable: `title`, `description`, `category`, `date`, `location`,
`total_seats`, `price`. At least one is required; only the fields sent are changed. The
`SET` clause is built dynamically from a whitelist of column names, with every value
parameterized.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

**Seat adjustment.** When `total_seats` changes, `available_seats` is recalculated as
`new_total_seats - confirmed tickets sold`. An event with 50 seats and 10 sold, updated to
60, ends up with 50 available. A new total below the tickets already sold is rejected with
`400`. Omitting `total_seats` leaves `available_seats` untouched. Changing `price` affects
only future bookings; existing bookings keep their original `total_price`.

`200 OK` — returns the updated event (same shape as create, no nested `organizer`).

Errors: `400` validation / empty body / `total_seats` below tickets sold · `401` ·
`403` not the owner · `404` event not found

### 7. `DELETE /events/:id`

Protected, owner only. Blocked while any `confirmed` booking exists, which preserves
booking history. Leftover `cancelled` bookings are removed with the event by the
`ON DELETE CASCADE` foreign key.

`200 OK`

```json
{ "success": true, "message": "Event deleted successfully", "data": null }
```

Errors: `400` event has confirmed bookings · `401` · `403` not the owner · `404` not found

### 8. `POST /bookings`

Protected, any authenticated user. Organizers may book other people's events but not their
own.

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Checked in order: event exists (`404`) → caller is not the organizer (`403`) → event date
has not passed (`400`) → enough seats (`400`). Then `total_price` is computed as
`tickets_booked * event.price`, the seats are decremented and the booking is inserted.

The read, the seat decrement and the insert run in **one transaction**, and the event row
is read with `SELECT ... FOR UPDATE`, so two simultaneous bookings cannot both pass the
seat check and oversell the event.

`201 Created`

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

Errors: `400` validation / insufficient seats / event already passed · `401` ·
`403` organizer booking own event · `404` event not found

### 9. `GET /bookings`

Protected. Returns only the caller's bookings, newest first, each with a nested `event`
summary. No bookings returns `200` with `"data": []`.

`200 OK`

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

Errors: `401` missing/invalid token

### 10. `PATCH /bookings/:id/cancel`

Protected, owner of the booking only.

Checked in order: booking exists (`404`) → caller owns it (`403`) → not already cancelled
(`409`) → event date has not passed (`400`). The status change and the seat refund happen
in one transaction.

`200 OK`

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

Errors: `400` invalid id / event already passed · `401` · `403` belongs to another user ·
`404` booking not found · `409` already cancelled

---

## Security notes

- **No string-concatenated SQL.** Every value reaches Postgres as a bound parameter
  (`$1, $2, ...`). The dynamic `PATCH` builder only ever interpolates column names from a
  fixed whitelist, never anything from the request.
- **Passwords** are bcrypt hashed with 10 salt rounds and excluded from every query that
  feeds a response.
- **Identity comes from the token**, never the body: `organizer_id` and `attendee_id` are
  read from `req.user`.
- **Login is uniform**: an unknown email and a wrong password return the same `401`
  message.
- **Errors are sanitized**: the central handler maps known failures to status codes and
  replies with a generic message for anything unexpected, logging the detail server-side.

## Deployment

| Part | Service |
| :--- | :--- |
| Database | **NeonDB** (hosted PostgreSQL) |
| Backend | **Vercel** (`@vercel/node`) |

The server is bundled with `tsup` into `dist/server.js`, and `vercel.json` routes every
request to that file.

Deploy steps:

```bash
npm install -g vercel
vercel login
npm run build
vercel --prod
```

Environment variables set in the Vercel project (Production):

| Variable | Value |
| :--- | :--- |
| `DATABASE_URL` | NeonDB connection string |
| `JWT_SECRET` | Secret used to sign JWTs |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |

`.env` is never uploaded (`.vercelignore`, `.gitignore`).

No migration step is needed: `initDB()` creates the tables on the first boot against the
NeonDB database.

`GET /` returns `200` and is suitable as a health check endpoint.
