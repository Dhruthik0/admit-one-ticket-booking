import { z } from 'zod';
import { pool } from '../db/pool.js';
import { assertUuid, conflict, forbidden, notFound } from '../errors.js';
import { assertEventId } from '../events/events.service.js';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: 'tickets must be a number' })
    .int('tickets must be a whole number')
    .min(1, 'You must book at least 1 ticket')
    // Postgres INTEGER limit; anything above can never fit an event anyway.
    .max(2_147_483_647, 'tickets is too large'),
});

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: 'CONFIRMED' | 'CANCELLED';
  bookedAt: Date;
  cancelledAt: Date | null;
  event: { id: string; code: string; name: string; venue: string; category: string; startsAt: string; price: number };
}

const BOOKING_SELECT = `
  SELECT b.id, b.user_id AS "userId", b.event_id AS "eventId", b.tickets,
         b.total_price AS "totalPrice", b.status, b.booked_at AS "bookedAt", b.cancelled_at AS "cancelledAt",
         json_build_object('id', e.id, 'code', e.code, 'name', e.name, 'venue', e.venue,
                           'category', e.category, 'startsAt', e.starts_at, 'price', e.price) AS event
  FROM bookings b JOIN events e ON e.id = b.event_id`;

async function getBooking(id: string): Promise<Booking> {
  const { rows } = await pool.query<Booking>(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
  return rows[0]!;
}

/**
 * Books tickets in a single atomic statement: seats are only decremented if the
 * event is upcoming and has enough seats, and the booking is inserted with the
 * price at that moment. Concurrent requests can therefore never oversell.
 */
export async function bookTickets(userId: string, eventId: string, tickets: number): Promise<Booking> {
  assertEventId(eventId);
  const { rows } = await pool.query<{ id: string }>(
    `WITH reserved AS (
       UPDATE events SET seats_available = seats_available - $2, updated_at = now()
       WHERE id = $1 AND starts_at > now() AND seats_available >= $2
       RETURNING id, price
     )
     INSERT INTO bookings (user_id, event_id, tickets, total_price)
     SELECT $3, id, $2, price * $2 FROM reserved
     RETURNING id`,
    [eventId, tickets, userId],
  );
  if (!rows[0]) throw await explainBookingFailure(eventId);
  return getBooking(rows[0].id);
}

/** Works out why the atomic booking matched no rows, to give the client a precise error. */
async function explainBookingFailure(eventId: string) {
  const { rows } = await pool.query<{ started: boolean; seats: number }>(
    'SELECT starts_at <= now() AS started, seats_available AS seats FROM events WHERE id = $1',
    [eventId],
  );
  const event = rows[0];
  if (!event) return notFound('Event not found');
  if (event.started) return conflict('This event has already started');
  if (event.seats === 0) return conflict('This event is sold out');
  return conflict(`Only ${event.seats} seat${event.seats === 1 ? '' : 's'} available`);
}

/** The user's bookings, newest first. */
export async function listUserBookings(userId: string): Promise<Booking[]> {
  const { rows } = await pool.query<Booking>(`${BOOKING_SELECT} WHERE b.user_id = $1 ORDER BY b.booked_at DESC`, [
    userId,
  ]);
  return rows;
}

/**
 * Cancels a confirmed booking owned by the user for an event that has not
 * started, and returns its tickets to the event, in one atomic statement.
 * The `status = 'CONFIRMED'` guard makes double cancellation impossible.
 */
export async function cancelBooking(userId: string, bookingId: string): Promise<Booking> {
  assertUuid(bookingId, 'Booking not found');
  const { rowCount } = await pool.query(
    `WITH cancelled AS (
       UPDATE bookings b SET status = 'CANCELLED', cancelled_at = now()
       FROM events e
       WHERE b.id = $1 AND b.user_id = $2 AND b.status = 'CONFIRMED'
         AND e.id = b.event_id AND e.starts_at > now()
       RETURNING b.event_id, b.tickets
     )
     UPDATE events SET seats_available = seats_available + c.tickets, updated_at = now()
     FROM cancelled c WHERE events.id = c.event_id`,
    [bookingId, userId],
  );
  if (!rowCount) throw await explainCancelFailure(userId, bookingId);
  return getBooking(bookingId);
}

async function explainCancelFailure(userId: string, bookingId: string) {
  const { rows } = await pool.query<{ ownerId: string; status: string; started: boolean }>(
    `SELECT b.user_id AS "ownerId", b.status, e.starts_at <= now() AS started
     FROM bookings b JOIN events e ON e.id = b.event_id WHERE b.id = $1`,
    [bookingId],
  );
  const booking = rows[0];
  if (!booking) return notFound('Booking not found');
  if (booking.ownerId !== userId) return forbidden('You can only cancel your own bookings');
  if (booking.status === 'CANCELLED') return conflict('This booking is already cancelled');
  return conflict('Bookings cannot be cancelled after the event has started');
}
