import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { api, daysFromNow, insertEvent, resetDb, signUp } from './helpers.js';

const seatsOf = async (eventId: string) =>
  (await pool.query('SELECT seats_available FROM events WHERE id = $1', [eventId])).rows[0].seats_available as number;

describe('POST /api/events/:id/book', () => {
  let user: string;
  let admin: string;
  let eventId: string;

  const book = (tickets: unknown, id = eventId, auth = user) =>
    api().post(`/api/events/${id}/book`).set('Authorization', auth).send({ tickets });

  beforeEach(async () => {
    await resetDb();
    user = (await signUp()).auth;
    admin = (await signUp('ADMIN')).auth;
    eventId = await insertEvent({ price: 49.99, seatsAvailable: 10 });
  });

  it('requires authentication', async () => {
    await api().post(`/api/events/${eventId}/book`).send({ tickets: 1 }).expect(401);
  });

  it('books tickets, stores the full booking record and decreases seats', async () => {
    const res = await book(3);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: expect.any(String),
      userId: expect.any(String),
      eventId,
      tickets: 3,
      totalPrice: 149.97,
      status: 'CONFIRMED',
      bookedAt: expect.any(String),
      cancelledAt: null,
    });
    expect(res.body.event).toMatchObject({ id: eventId, name: 'Neon Nights Live' });
    expect(await seatsOf(eventId)).toBe(7);
  });

  it('allows booking exactly the remaining seats, then reports sold out', async () => {
    await book(10).expect(201);
    expect(await seatsOf(eventId)).toBe(0);
    const res = await book(1);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('This event is sold out');
  });

  it('locks in the ticket price at the time of booking', async () => {
    const first = await book(2);
    await api().put(`/api/events/${eventId}`).set('Authorization', admin).send({ price: 100 }).expect(200);
    const mine = await api().get('/api/bookings/me').set('Authorization', user);
    const original = mine.body.find((b: { id: string }) => b.id === first.body.id);
    expect(original.totalPrice).toBe(99.98);
  });

  it.each([
    ['zero', 0],
    ['negative', -2],
    ['fractional', 1.5],
    ['a numeric string', '2'],
    ['missing', undefined],
  ])('rejects a %s ticket count with 400 and leaves seats unchanged', async (_label, tickets) => {
    const res = await book(tickets);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('rejects more tickets than seats available with a clear error and leaves seats unchanged', async () => {
    const res = await book(11);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Only 10 seats available');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('rejects booking an event that has already started', async () => {
    const past = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 50 });
    const res = await book(1, past);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('This event has already started');
    expect(await seatsOf(past)).toBe(50);
  });

  it('returns 404 for an unknown event', async () => {
    await book(1, '00000000-0000-0000-0000-000000000000').expect(404);
  });

  it('never oversells under concurrent requests', async () => {
    const small = await insertEvent({ seatsAvailable: 5 });
    const results = await Promise.all(Array.from({ length: 12 }, () => book(1, small)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await seatsOf(small)).toBe(0);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  let user: string;
  let admin: string;
  let eventId: string;

  beforeEach(async () => {
    await resetDb();
    user = (await signUp()).auth;
    admin = (await signUp('ADMIN')).auth;
    eventId = await insertEvent({ seatsAvailable: 10 });
  });

  it('lets an admin add seats', async () => {
    const res = await api().post(`/api/events/${eventId}/add-seats`).set('Authorization', admin).send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(60);
  });

  it('forbids regular users', async () => {
    await api().post(`/api/events/${eventId}/add-seats`).set('Authorization', user).send({ seats: 5 }).expect(403);
    expect(await seatsOf(eventId)).toBe(10);
  });

  it.each([0, -5, 2.5, '5'])('rejects an invalid seat count (%s) with 400', async (seats) => {
    await api().post(`/api/events/${eventId}/add-seats`).set('Authorization', admin).send({ seats }).expect(400);
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('returns 404 for an unknown event', async () => {
    await api()
      .post('/api/events/00000000-0000-0000-0000-000000000000/add-seats')
      .set('Authorization', admin)
      .send({ seats: 5 })
      .expect(404);
  });
});
