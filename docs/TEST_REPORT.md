# Test report

Generated on 2026-12-11 by running the suites locally (`npm test` in each package).

| Suite | Files | Tests | Result |
|---|---|---|---|
| Backend API (Vitest + Supertest against PostgreSQL 16) | 6 | 77 | All passed |
| Frontend (Vitest + Testing Library, jsdom) | 6 | 33 | All passed |

The frontend suite was also run with `TZ=UTC` to confirm the IST date handling does not depend on the machine's time zone.

## Backend coverage (`npm run test:coverage`)

```
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |    97.8 |    89.87 |   98.48 |   98.42 |                   
 src               |   91.11 |    72.22 |    92.3 |   94.59 |                   
  config.ts        |      80 |       50 |     100 |     100 | 6-15              
  errors.ts        |   89.28 |       90 |   88.88 |    90.9 | 45-46             
 src/auth          |    97.5 |    92.85 |     100 |   97.29 |                   
  auth.service.ts  |   95.65 |    83.33 |     100 |   95.45 | 59                
 src/bookings      |     100 |    94.44 |     100 |     100 |                   
  ...gs.service.ts |     100 |    94.44 |     100 |     100 | 69                
 src/events        |     100 |    96.55 |     100 |     100 |                   
  events.schema.ts |     100 |       80 |     100 |     100 | 43                
-------------------|---------|----------|---------|---------|-------------------
```

`server.ts`, `db/migrate.ts` and `db/seed.ts` are CLI entry points and are excluded from coverage.

## Test cases

### Backend


**tests/events.test.ts**

- ✅ Events API › authentication & authorization › rejects requests without a token
- ✅ Events API › authentication & authorization › rejects a tampered or malformed token
- ✅ Events API › authentication & authorization › forbids non-admins from creating, updating or deleting events
- ✅ Events API › POST /api/events › creates an event and returns it with an id
- ✅ Events API › POST /api/events › normalises the event code to trimmed upper case
- ✅ Events API › POST /api/events › rejects a duplicate event code with a clear 409, regardless of case
- ✅ Events API › POST /api/events › rejects creating an event that starts in the past
- ✅ Events API › POST /api/events › rejects unknown category with 400
- ✅ Events API › POST /api/events › rejects negative price with 400
- ✅ Events API › POST /api/events › rejects fractional seats with 400
- ✅ Events API › POST /api/events › rejects negative seats with 400
- ✅ Events API › POST /api/events › rejects invalid date with 400
- ✅ Events API › POST /api/events › rejects empty name with 400
- ✅ Events API › GET /api/events › lists only upcoming events, soonest first
- ✅ Events API › GET /api/events/:id › returns a single event, or 404 for an unknown / malformed id
- ✅ Events API › PUT /api/events/:id › updates only the provided fields
- ✅ Events API › PUT /api/events/:id › rejects moving an event into the past
- ✅ Events API › PUT /api/events/:id › rejects changing the code to another event's code
- ✅ Events API › PUT /api/events/:id › allows keeping its own code
- ✅ Events API › PUT /api/events/:id › returns 404 for an unknown event and 400 for invalid fields
- ✅ Events API › DELETE /api/events/:id › deletes an event
- ✅ Events API › DELETE /api/events/:id › returns 404 for an unknown event

**tests/booking.test.ts**

- ✅ POST /api/events/:id/book › requires authentication
- ✅ POST /api/events/:id/book › books tickets, stores the full booking record and decreases seats
- ✅ POST /api/events/:id/book › allows booking exactly the remaining seats, then reports sold out
- ✅ POST /api/events/:id/book › locks in the ticket price at the time of booking
- ✅ POST /api/events/:id/book › rejects a zero ticket count with 400 and leaves seats unchanged
- ✅ POST /api/events/:id/book › rejects a negative ticket count with 400 and leaves seats unchanged
- ✅ POST /api/events/:id/book › rejects a fractional ticket count with 400 and leaves seats unchanged
- ✅ POST /api/events/:id/book › rejects a a numeric string ticket count with 400 and leaves seats unchanged
- ✅ POST /api/events/:id/book › rejects a missing ticket count with 400 and leaves seats unchanged
- ✅ POST /api/events/:id/book › rejects more tickets than seats available with a clear error and leaves seats unchanged
- ✅ POST /api/events/:id/book › rejects booking an event that has already started
- ✅ POST /api/events/:id/book › returns 404 for an unknown event
- ✅ POST /api/events/:id/book › never oversells under concurrent requests
- ✅ POST /api/events/:id/add-seats › lets an admin add seats
- ✅ POST /api/events/:id/add-seats › forbids regular users
- ✅ POST /api/events/:id/add-seats › rejects an invalid seat count (0) with 400
- ✅ POST /api/events/:id/add-seats › rejects an invalid seat count (-5) with 400
- ✅ POST /api/events/:id/add-seats › rejects an invalid seat count (2.5) with 400
- ✅ POST /api/events/:id/add-seats › rejects an invalid seat count (5) with 400
- ✅ POST /api/events/:id/add-seats › returns 404 for an unknown event

**tests/search.test.ts**

- ✅ GET /api/events/search › requires authentication
- ✅ GET /api/events/search › returns all upcoming events when no filters are given
- ✅ GET /api/events/search › matches name case-insensitively and partially
- ✅ GET /api/events/search › treats LIKE wildcards in the search text literally
- ✅ GET /api/events/search › filters by venue (partial) and category (exact)
- ✅ GET /api/events/search › filters by an inclusive price range
- ✅ GET /api/events/search › filters by date range, including past events when "from" is in the past
- ✅ GET /api/events/search › combines filters with AND
- ✅ GET /api/events/search › returns results soonest first
- ✅ GET /api/events/search › rejects unknown category with 400
- ✅ GET /api/events/search › rejects non-numeric price with 400
- ✅ GET /api/events/search › rejects min price above max price with 400
- ✅ GET /api/events/search › rejects invalid date with 400

**tests/my-bookings-cancel.test.ts**

- ✅ GET /api/bookings/me › requires authentication
- ✅ GET /api/bookings/me › returns only the caller's bookings, newest first, with event details
- ✅ GET /api/bookings/me › returns an empty list for a user with no bookings
- ✅ POST /api/bookings/:id/cancel › requires authentication
- ✅ POST /api/bookings/:id/cancel › cancels the booking and returns its tickets to the event
- ✅ POST /api/bookings/:id/cancel › cannot be cancelled twice, and seats are only returned once
- ✅ POST /api/bookings/:id/cancel › only the user who made the booking can cancel it
- ✅ POST /api/bookings/:id/cancel › cannot be cancelled once the event has started
- ✅ POST /api/bookings/:id/cancel › returns 404 for an unknown or malformed booking id
- ✅ POST /api/bookings/:id/cancel › cancelling concurrently only returns the seats once

**tests/auth.test.ts**

- ✅ Auth API › POST /api/auth/register › creates a user and returns a token without the password hash
- ✅ Auth API › POST /api/auth/register › treats emails case-insensitively
- ✅ Auth API › POST /api/auth/register › never lets a client self-assign the admin role
- ✅ Auth API › POST /api/auth/register › rejects missing name with 400 and field details
- ✅ Auth API › POST /api/auth/register › rejects invalid email with 400 and field details
- ✅ Auth API › POST /api/auth/register › rejects short password with 400 and field details
- ✅ Auth API › POST /api/auth/login › returns a token for valid credentials
- ✅ Auth API › POST /api/auth/login › rejects a wrong password with a generic 401
- ✅ Auth API › POST /api/auth/login › rejects an unknown email with the same generic 401

**tests/health.test.ts**

- ✅ GET /api/health › reports the API is up
- ✅ GET /api/health › returns a JSON 404 for unknown routes
- ✅ error handling › answers malformed JSON bodies with a clear 400

### Frontend


**src/lib/relative.test.ts**

- ✅ startsIn (IST calendar days) › says "Started" once the start time has passed
- ✅ startsIn (IST calendar days) › says "Today" for a daytime start later today and "Tonight" from 5 PM
- ✅ startsIn (IST calendar days) › says "Tomorrow" for the next calendar day, even if under 24 hours away
- ✅ startsIn (IST calendar days) › uses the Indian calendar day, not UTC: 2 AM IST on the 5th is still "Tomorrow"
- ✅ startsIn (IST calendar days) › counts calendar days for the next few weeks
- ✅ startsIn (IST calendar days) › stays quiet for events more than a month away

**src/lib/availability.test.ts**

- ✅ bookingAvailability › is open for an upcoming event with seats
- ✅ bookingAvailability › is closed with a reason when sold out
- ✅ bookingAvailability › is closed once the event has started, even with seats left
- ✅ bookingAvailability › caps a single booking at 10 tickets even when more seats remain
- ✅ canCancel › allows cancelling a confirmed booking for an upcoming event
- ✅ canCancel › does not allow cancelling twice
- ✅ canCancel › does not allow cancelling after the event started

**src/lib/dates.test.ts**

- ✅ IST date helpers › reads a date-time input as India Standard Time
- ✅ IST date helpers › fills a date-time input with the IST wall-clock time
- ✅ IST date helpers › turns a date filter into the start or end of that day in IST

**src/lib/format.test.ts**

- ✅ formatMoney › shows rupees without paise for whole amounts
- ✅ formatMoney › keeps two decimal places when there are paise
- ✅ formatMoney › groups digits the Indian way (lakhs and crores)
- ✅ formatDateTime › shows Indian-style dates in IST with the zone labelled
- ✅ dateParts › uses the IST calendar day for the ticket date block

**src/components/TicketCard.test.tsx**

- ✅ TicketCard › shows the event details, price and how soon it starts
- ✅ TicketCard › asks for confirmation with a full summary before booking anything

**src/pages/BookingsPage.test.tsx**

- ✅ BookingsPage › separates upcoming bookings from past and cancelled ones
- ✅ BookingsPage › only offers cancellation on upcoming confirmed bookings
- ✅ BookingsPage › confirms before cancelling and says how many tickets are released

**src/components/TicketCard.test.tsx**

- ✅ TicketCard › books only after the user confirms, then shows the booking reference
- ✅ TicketCard › lets the user back out of the confirmation without booking
- ✅ TicketCard › keeps the confirmation open and explains the problem when booking fails
- ✅ TicketCard › never lets the quantity go above the seats left or below 1
- ✅ TicketCard › explains the per-booking limit once the user reaches it
- ✅ TicketCard › disables booking when the event is sold out
- ✅ TicketCard › disables booking when the event has already started
