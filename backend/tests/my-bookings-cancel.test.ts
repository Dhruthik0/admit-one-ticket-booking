import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { api, daysFromNow, insertEvent, resetDb, signUp } from './helpers.js';

const seatsOf = async (eventId: string) =>
  (await pool.query('SELECT seats_available FROM events WHERE id = $1', [eventId])).rows[0].seats_available as number;

/** Creates a confirmed booking directly, e.g. for an event that has since started. */
async function insertBooking(email: string, eventId: string, tickets = 2) {
  const { rows } = await pool.query(
    `INSERT INTO bookings (user_id, event_id, tickets, total_price)
     SELECT u.id, $2, $3, 10 * $3 FROM users u WHERE u.email = $1 RETURNING id`,
    [email, eventId, tickets],
  );
  return rows[0].id as string;
}

describe('GET /api/bookings/me', () => {
  beforeEach(resetDb);

  it('requires authentication', async () => {
    await api().get('/api/bookings/me').expect(401);
  });

  it("returns only the caller's bookings, newest first, with event details", async () => {
    const alice = await signUp();
    const bob = await signUp();
    const concert = await insertEvent({ name: 'Concert' });
    const derby = await insertEvent({ name: 'Derby', category: 'sports' });

    await api().post(`/api/events/${concert}/book`).set('Authorization', alice.auth).send({ tickets: 1 }).expect(201);
    await api().post(`/api/events/${derby}/book`).set('Authorization', alice.auth).send({ tickets: 2 }).expect(201);
    await api().post(`/api/events/${derby}/book`).set('Authorization', bob.auth).send({ tickets: 4 }).expect(201);

    const res = await api().get('/api/bookings/me').set('Authorization', alice.auth);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.map((b: { event: { name: string } }) => b.event.name)).toEqual(['Derby', 'Concert']);
    expect(res.body[0].event).toMatchObject({ category: 'sports', venue: 'Harbor Arena' });
  });

  it('returns an empty list for a user with no bookings', async () => {
    const { auth } = await signUp();
    expect((await api().get('/api/bookings/me').set('Authorization', auth)).body).toEqual([]);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  let alice: Awaited<ReturnType<typeof signUp>>;
  let eventId: string;
  let bookingId: string;

  const cancel = (id = bookingId, auth = alice.auth) =>
    api().post(`/api/bookings/${id}/cancel`).set('Authorization', auth);

  beforeEach(async () => {
    await resetDb();
    alice = await signUp();
    eventId = await insertEvent({ seatsAvailable: 10 });
    const res = await api().post(`/api/events/${eventId}/book`).set('Authorization', alice.auth).send({ tickets: 3 });
    bookingId = res.body.id;
  });

  it('requires authentication', async () => {
    await api().post(`/api/bookings/${bookingId}/cancel`).expect(401);
  });

  it('cancels the booking and returns its tickets to the event', async () => {
    expect(await seatsOf(eventId)).toBe(7);
    const res = await cancel();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: bookingId, status: 'CANCELLED', cancelledAt: expect.any(String) });
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('cannot be cancelled twice, and seats are only returned once', async () => {
    await cancel().expect(200);
    const res = await cancel();
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('This booking is already cancelled');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('only the user who made the booking can cancel it', async () => {
    const mallory = await signUp();
    const res = await cancel(bookingId, mallory.auth);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('You can only cancel your own bookings');
    expect(await seatsOf(eventId)).toBe(7);
  });

  it('cannot be cancelled once the event has started', async () => {
    const started = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 5 });
    const oldBooking = await insertBooking(alice.email, started);
    const res = await cancel(oldBooking);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Bookings cannot be cancelled after the event has started');
    expect(await seatsOf(started)).toBe(5);
  });

  it('returns 404 for an unknown or malformed booking id', async () => {
    await cancel('00000000-0000-0000-0000-000000000000').expect(404);
    await cancel('nope').expect(404);
  });

  it('cancelling concurrently only returns the seats once', async () => {
    const results = await Promise.all([cancel(), cancel(), cancel()]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await seatsOf(eventId)).toBe(10);
  });
});
