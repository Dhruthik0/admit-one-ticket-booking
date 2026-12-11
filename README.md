# Admit One: event ticket booking system

A full-stack event ticketing app for India. People browse upcoming concerts, conferences, matches and plays in Indian cities. They can search and filter events, book tickets and cancel bookings until doors open. Admins create, edit and delete events and add seats.

It was built test-first as a TDD kata. The backend is a REST API in TypeScript and Express on PostgreSQL. The frontend is a React single-page app styled with Tailwind CSS.

![What's on](docs/screenshots/02-whats-on.png)

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Running the tests](#running-the-tests)
- [API reference](#api-reference)
- [Business rules and how they are enforced](#business-rules-and-how-they-are-enforced)
- [Project structure](#project-structure)
- [Development process (TDD)](#development-process-tdd)
- [Test report](#test-report)
- [My AI Usage](#my-ai-usage)

---

## Features

**Built for India**
- **Rupees:** prices are in Indian rupees, with Indian digit grouping (`₹1,499`, `₹1,50,000`). Paise are shown only when an amount has them (`₹72.50`).
- **IST everywhere:** every date and time is shown and entered in **India Standard Time** (Asia/Kolkata), in Indian format, for example "Tue, 14 Dec, 9:00 pm IST". This holds whatever time zone the viewer's device is in. Admin date entry, date filters and countdown labels ("Tomorrow") all use IST calendar days.
- **Demo data:** made-up events at real Indian venues in Mumbai, Delhi, Bengaluru, Hyderabad, Jaipur, Goa and Kolkata.

**Everyone (signed in)**
- Register and sign in. Sessions use JWTs, and the app signs you out automatically when a token expires.
- **What's on:** every upcoming event, soonest first, each shown as a ticket. The colored edge shows the category, and a perforated tear line separates the details from the price stub.
- **Search and filter:** by name, venue, category, date range and price range. Filters can be combined.
- **Book, then confirm:** a quantity stepper shows the running total, for example "Book 3 tickets for ₹4,497". Clicking it opens a **confirmation window** with the event, venue, date, ticket count × price and the total. Nothing is booked until you click **Confirm booking**. The same window then shows your **booking reference**, or, if the booking fails (for example, someone took the last seats), the reason, so you can adjust and try again.
- Booking is disabled, with the reason shown, when an event is **Sold out** or has **Already started**. A "Max 10 per booking" hint appears when you reach the limit.
- **My bookings:** split into **Upcoming** and **Past and cancelled**, with a total such as "5 tickets for 3 upcoming events". **Cancel booking** opens a confirmation that says how many tickets will be released, and it's offered only while cancellation is still allowed. Cancelled bookings get a "Cancelled" stamp.

**Admins**
- **Manage events:** create and edit events, delete them and add seats. Past events are listed too.
- Deleting asks for confirmation and warns that the event's bookings will be removed.
- Editing sends only the fields you changed, so you can fix a typo on an event that has already started without the API rejecting its past date. If nothing changed, the form says so.
- The date picker won't accept a past date for a new event, and the API enforces the same rule.

**Small details**
- **Event tickets:** a countdown label on each ticket ("Tonight", "Tomorrow", "In 5 days"), counted in calendar days so that 8 AM tomorrow says "Tomorrow". Low stock is highlighted ("Only 4 seats left").
- **Loading:** ticket-shaped placeholders appear while lists load.
- **Search:** the "Venue, dates and price" panel shows how many filters are active. The "To" date can't be set before "From", and a minimum price above the maximum is caught before searching.
- **Sign-in:** a show/hide password toggle. After signing in you return to the page you were trying to open. When a token expires, the app signs you out and shows "Your session expired".
- **Browser tabs:** every page sets its own tab title.

**Accessibility and quality**
- Dialogs use the native `<dialog>` element: focus stays inside, **Esc** or a click on the dimmed background closes them, and the safe choice ("Go back", "Keep booking") has focus where an action can't be undone.
- A "Skip to content" link is the first tab stop. Keyboard focus is always visible, every control is labelled, and success and error messages are read out by screen readers.
- Responsive from 390 px phones up to desktop, with support for reduced motion.

## Screenshots

| | |
|---|---|
| **Sign in** ![Sign in](docs/screenshots/01-sign-in.png) | **Search and filters** ![Search](docs/screenshots/03-search-filters.png) |
| **Confirm before booking** ![Confirm](docs/screenshots/04-confirm-booking.png) | **Booked, with reference** ![Booked](docs/screenshots/04b-booked.png) |
| **Sold-out event (Book disabled)** ![Sold out](docs/screenshots/05-sold-out.png) | **My bookings: upcoming, past and cancelled** ![My bookings](docs/screenshots/06-my-bookings.png) |
| **Confirm before cancelling** ![Cancel](docs/screenshots/06b-cancel-confirm.png) | **Admin: manage events** ![Admin](docs/screenshots/07-admin-console.png) |
| **Mobile** ![Mobile](docs/screenshots/08-mobile.png) | |

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| API | Node.js, TypeScript, Express 5 | Express 5 forwards errors thrown in async handlers to the error middleware, so routes stay short. |
| Database | PostgreSQL 16 (Docker) | Transactions, CHECK constraints and unique indexes enforce the business rules in the database itself. |
| Data access | `pg` with hand-written SQL | No ORM. The booking and cancellation logic is each one short, readable SQL statement. |
| Validation | Zod | One schema per request body, with error messages listed per field. |
| Auth | bcrypt password hashes, JWT bearer tokens | Stateless sessions, with role checks done in middleware. |
| Frontend | React 19, React Router, Tailwind CSS 4, Vite | A single-page app. The Vite dev server forwards `/api` to the backend, so no CORS setup is needed in development. |
| Tests | Vitest, Supertest (API), Testing Library (UI) | API tests run against a real PostgreSQL test database. |

## Run it locally

### Prerequisites

- **Node.js 20 or newer** (developed on Node 24)
- **Docker** with Docker Compose (for PostgreSQL)

### 1. Start PostgreSQL

```bash
docker compose up -d
```

This starts PostgreSQL 16 on **localhost:5544** and creates two databases: `ticketing` for development and `ticketing_test` for the test suite. Port 5544 avoids clashing with a local Postgres; change it in `docker-compose.yml` and `.env` if needed.

### 2. Backend API

```bash
cd backend
cp .env.example .env      # defaults work as-is for local use
npm install
npm run db:seed           # creates the tables, an admin, a demo user and 10 demo events
npm run dev               # http://localhost:4000
```

The schema is also applied automatically whenever the server starts (`src/db/schema.sql` is idempotent).

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Open http://localhost:5173 and sign in:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| User | `demo@example.com` | `Demo@12345` |

Or create your own account. New accounts are always regular users; the admin login comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`. Change those defaults, and `JWT_SECRET`, anywhere other than your own machine.

### Production build

```bash
cd backend  && npm run build && npm start      # serves the API from dist/
cd frontend && npm run build && npm run preview
```

## Running the tests

PostgreSQL must be running (`docker compose up -d`).

```bash
cd backend
npm test                  # 89 API tests against the ticketing_test database
npm run test:coverage     # same, with a coverage report

cd ../frontend
npm test                  # 37 UI and logic tests
```

Every API test starts by truncating the test database, so tests are independent and can be run in any order. Test files run one at a time because they share one database.

## API reference

All endpoints take and return JSON. Errors always look like `{ "error": "message" }`; validation errors add `details: [{ field, message }]`.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | none | `{ name, email, password }` → `201 { token, user }` |
| POST | `/api/auth/login` | none | `{ email, password }` → `{ token, user }` |
| GET | `/api/events` | user | Upcoming events, soonest first |
| GET | `/api/events/search` | user | Query: `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| GET | `/api/events/:id` | user | One event |
| POST | `/api/events` | admin | Create: `{ code, name, description?, venue, category, startsAt, price, seatsAvailable }` |
| PUT | `/api/events/:id` | admin | Partial update with any of the fields above except `seatsAvailable` |
| DELETE | `/api/events/:id` | admin | `204`; deletes the event's bookings too |
| POST | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }`, the only way to change seats after creation |
| POST | `/api/events/:id/book` | user | `{ "tickets": 2 }` → `201` booking |
| GET | `/api/bookings/me` | user | The caller's bookings, newest first, with event details |
| POST | `/api/bookings/:id/cancel` | owner | Cancels and returns the tickets to the event |

Send `Authorization: Bearer <token>` on protected routes. Categories: `concert`, `conference`, `sports`, `theatre`, `comedy`, `festival`, `other`. Dates are ISO 8601 with a time zone, for example `2027-03-05T19:00:00+05:30` (7 PM IST). Prices are in Indian rupees (INR), and the UI shows them as `₹1,499` or `₹72.50`, with lakh/crore grouping.

Status codes: `400` invalid input, `401` missing or invalid token, `403` not allowed (not an admin, or not your booking), `404` not found, `409` conflicts with the current state (duplicate code, sold out, already started, already cancelled).

## Business rules and how they are enforced

| Rule | Where it is enforced |
|---|---|
| **Unique event code** | `UNIQUE` constraint on `events.code`. The unique-violation error is turned into `409 Event code "X" already exists`. Codes are trimmed and upper-cased first, so `jazz-01` and `JAZZ-01` count as the same code. This holds on update as well as create. |
| **Ticket count is a whole number ≥ 1 and ≤ seats available** | Zod checks for an integer of at least 1 (strings like `"2"` and values like `1.5` are rejected with `400`). The seat limit is checked in the booking SQL itself; see below. |
| **Seats never change on an invalid request** | Validation runs before any write. The seat update is part of the same SQL statement as the booking insert, so either both happen or neither does. |
| **No overselling, even with simultaneous requests** | Booking is one statement: `UPDATE events SET seats_available = seats_available - n WHERE id = $1 AND starts_at > now() AND seats_available >= n`, followed in the same statement by the booking `INSERT`. Postgres locks the row, so a second request sees the updated count. A `CHECK (seats_available >= 0)` constraint backs this up. Tested by sending 12 booking requests at once for 5 seats. |
| **No booking past events** | `starts_at > now()` is part of the same booking statement. The response is `409 This event has already started`. |
| **Booking record** | `bookings` stores the user, event, number of tickets, `total_price` (calculated in SQL as the price at that moment × tickets, so later price changes don't affect it), `booked_at`, and a `status` of `CONFIRMED` or `CANCELLED`. |
| **Cancellation: only the owner, only before the event starts, only once** | One statement sets the booking to `CANCELLED` only if it belongs to the caller, is still `CONFIRMED` and its event hasn't started; the same statement returns its tickets to the event. If nothing matched, a follow-up query picks the precise error: `404`, `403`, `409 already cancelled` or `409 event has started`. Tested by sending three cancellation requests at once: the seats come back exactly once. |
| **Seats can't be overwritten** | `PUT /api/events/:id` rejects `seatsAvailable` (`400 … use add-seats`). Otherwise an admin saving from an out-of-date screen would undo bookings made in the meantime. Seats change only by atomic increments and decrements: booking, cancellation and add-seats. The admin form disables the seats field when editing and points to **Add seats**. |
| **Numbers stay in range** | Tickets and seats have upper limits, and a seat total that would overflow Postgres `INTEGER` returns `400 That number is too large` instead of a 500 error. Prices with more than 2 decimal places are rejected rather than silently rounded. |
| **Tokens can't outlive their account or role** | `authenticate` checks that the user still exists (`401 This account no longer exists`) and reads the role from the database, so removing someone's admin role takes effect immediately. |
| **Event dates are in the future** | Creating an event, or moving one to a new date, with a start time that has already passed is rejected with `400 Event date must be in the future`. |
| **Admin-only actions** | `authenticate`, then `requireAdmin` middleware. Users can't give themselves the admin role at registration. |
| **Account input** | Emails are trimmed and lower-cased (`" Alice@X.com"` and `"alice@x.com"` are the same account). Passwords are limited to 72 bytes, the most bcrypt actually checks. |

The concurrency tests are listed in [docs/TEST_REPORT.md](docs/TEST_REPORT.md#concurrency-coverage).

### Known limits

These are deliberately out of scope for this kata:
- **No login rate limiting:** add a limiter (for example, per IP and per email) before going live.
- **No idempotency keys:** the UI blocks double-clicks, and a test covers it, but a client that retries after a network timeout could book twice.
- **Session token in `localStorage`:** this is simple, but a cross-site scripting bug elsewhere could read it. An httpOnly cookie is the stronger option.
- **Seat capacity can only grow:** admins can add seats but not remove them. Reducing capacity safely needs a rule for what happens to existing bookings.
- **Deleting an event removes its bookings:** the confirmation dialog warns about this.

## Project structure

```
.
├── docker-compose.yml          PostgreSQL 16 (dev + test databases)
├── backend/
│   ├── src/
│   │   ├── app.ts              Express app factory (no listen, so tests can drive it)
│   │   ├── server.ts           Entry point: migrate, then listen
│   │   ├── config.ts           Environment settings (stops at startup if a required one is missing)
│   │   ├── errors.ts           AppError, HTTP error helpers, JSON error handler, UUID guard
│   │   ├── db/                 Connection pool, schema.sql, migrate and seed scripts
│   │   ├── auth/               register/login service, JWT middleware, routes
│   │   ├── events/             Zod schemas, CRUD + search service, routes
│   │   └── bookings/           Booking/cancellation service and routes
│   └── tests/                  API tests, one file per feature, plus shared helpers
├── frontend/
│   └── src/
│       ├── api.ts              Typed API client, session storage
│       ├── auth.tsx            Sign-in state shared across the app (AuthContext)
│       ├── toast.tsx           Status messages
│       ├── lib/                Booking availability rules, IST date helpers, countdown labels, INR formatting, category colors
│       ├── components/         Ticket, TicketCard, Modal, EventForm, TicketSkeleton (+ tests)
│       └── pages/              Sign in/register, What's on, My bookings, Manage events
└── docs/
    ├── screenshots/
    └── TEST_REPORT.md
```

Design notes:
- **Layers:** route handlers parse input and call a service, and services own the SQL and business rules. Each feature has its own folder.
- **The database guards its own data:** unique constraints, CHECK constraints and conditional updates enforce the rules. A buggy caller can't oversell an event or reuse an event code.
- **The UI applies the same rules as the API:** `frontend/src/lib/availability.ts` disables buttons before a request is made, but the server stays the authority.

## Development process (TDD)

The backend was built in red-green-refactor cycles, and the commit history shows them. Each feature starts with a `test(...)` commit containing failing tests, followed by a `feat(...)` commit that makes them pass, plus `refactor:` commits where code was cleaned up:

```
test(auth)      → feat(auth)
test(events)    → feat(events)      CRUD and access control
test(events)    → feat(events)      search
test(bookings)  → feat(bookings)    booking and add-seats
test(bookings)  → feat(bookings)    my bookings and cancellation
refactor        shared UUID guard and test helpers
test(web)       → feat(web)         ticket card availability and booking stepper
test            → feat(events)      future-only event dates
                → feat(web)         booking confirmation, bookings sections, polish
test(web)       → feat(web)         prices in Indian rupees
test(web)       → feat              India-based: IST dates and times, Indian demo events
test            → fix               edge cases: lost update on seats, overflow, stale tokens, input limits
```

Run `git log --oneline` to see the full history.

## Test report

Full report: [docs/TEST_REPORT.md](docs/TEST_REPORT.md)

| Suite | Tests | Result |
|---|---|---|
| Backend API | 89 | All passing |
| Frontend | 37 | All passing |
| Backend coverage | | 98.5% lines, 90.4% branches |

## My AI Usage

> **TODO:** this section has not been written yet and must be completed before submission.
