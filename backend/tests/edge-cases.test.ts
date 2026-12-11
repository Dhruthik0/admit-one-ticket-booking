import { beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { api, eventPayload, insertEvent, resetDb, seatsOf, signUp } from './helpers.js';

const INT_MAX = 2_147_483_647;

describe('Edge cases and race conditions', () => {
  let admin: string;
  let user: Awaited<ReturnType<typeof signUp>>;

  beforeEach(async () => {
    await resetDb();
    admin = (await signUp('ADMIN')).auth;
    user = await signUp();
  });

  describe('seat count integrity', () => {
    it('does not let PUT overwrite seats (a stale admin screen would undo sales); add-seats is the way', async () => {
      const id = await insertEvent({ seatsAvailable: 10 });
      await api().post(`/api/events/${id}/book`).set('Authorization', user.auth).send({ tickets: 3 }).expect(201);
      const res = await api().put(`/api/events/${id}`).set('Authorization', admin).send({ seatsAvailable: 10 });
      expect(res.status).toBe(400);
      expect(res.body.details[0]).toEqual({
        field: 'seatsAvailable',
        message: 'Seats cannot be set on update; use POST /api/events/:id/add-seats',
      });
      expect(await seatsOf(id)).toBe(7);
    });

    it('conserves seats under a concurrent mix of bookings, cancellations and added seats', async () => {
      const id = await insertEvent({ seatsAvailable: 20 });
      const users = await Promise.all(Array.from({ length: 4 }, () => signUp()));
      const first = await Promise.all(
        users.map((u) => api().post(`/api/events/${id}/book`).set('Authorization', u.auth).send({ tickets: 2 })),
      );

      await Promise.all([
        ...users.flatMap((u) => [1, 2, 3].map((t) => api().post(`/api/events/${id}/book`).set('Authorization', u.auth).send({ tickets: t }))),
        ...first.map((r, i) => api().post(`/api/bookings/${r.body.id}/cancel`).set('Authorization', users[i]!.auth)),
        api().post(`/api/events/${id}/add-seats`).set('Authorization', admin).send({ seats: 5 }),
        api().post(`/api/events/${id}/add-seats`).set('Authorization', admin).send({ seats: 5 }),
      ]);

      const { rows } = await pool.query(
        `SELECT COALESCE(SUM(tickets), 0)::int AS held FROM bookings WHERE event_id = $1 AND status = 'CONFIRMED'`,
        [id],
      );
      // Every seat is either still available or held by exactly one confirmed booking.
      expect((await seatsOf(id)) + rows[0].held).toBe(20 + 10);
      expect(await seatsOf(id)).toBeGreaterThanOrEqual(0);
    });

    it('rejects simultaneous creation of two events with the same code: exactly one wins', async () => {
      const results = await Promise.all(
        [1, 2, 3].map(() => api().post('/api/events').set('Authorization', admin).send(eventPayload({ code: 'RACE-1' }))),
      );
      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    });
  });

  describe('number limits (no 500s)', () => {
    it('rejects ticket counts beyond what the database can hold with a 400, not a crash', async () => {
      const id = await insertEvent();
      await api().post(`/api/events/${id}/book`).set('Authorization', user.auth).send({ tickets: 3e9 }).expect(400);
    });

    it('rejects an oversized add-seats request with a 400', async () => {
      const id = await insertEvent();
      await api().post(`/api/events/${id}/add-seats`).set('Authorization', admin).send({ seats: 3e9 }).expect(400);
    });

    it('answers a seat total that would overflow with a clear 400, leaving seats unchanged', async () => {
      const id = await insertEvent({ seatsAvailable: INT_MAX - 10 });
      const res = await api().post(`/api/events/${id}/add-seats`).set('Authorization', admin).send({ seats: 100 });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('That number is too large');
      expect(await seatsOf(id)).toBe(INT_MAX - 10);
    });

    it('rejects prices with more than 2 decimal places instead of silently rounding', async () => {
      const res = await api().post('/api/events').set('Authorization', admin).send(eventPayload({ price: 10.555 }));
      expect(res.status).toBe(400);
      expect(res.body.details[0].message).toBe('Price can have at most 2 decimal places');
      await api().post('/api/events').set('Authorization', admin).send(eventPayload({ price: 10.55 })).expect(201);
    });
  });

  describe('tokens that outlive the account or role', () => {
    it('rejects a valid token whose user no longer exists with 401, not a 500', async () => {
      await pool.query('DELETE FROM users WHERE email = $1', [user.email]);
      const id = await insertEvent();
      const res = await api().post(`/api/events/${id}/book`).set('Authorization', user.auth).send({ tickets: 1 });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('This account no longer exists');
    });

    it('applies a role change immediately, without waiting for the token to expire', async () => {
      const demoted = await signUp('ADMIN');
      await pool.query(`UPDATE users SET role = 'USER' WHERE email = $1`, [demoted.email]);
      const id = await insertEvent();
      await api().delete(`/api/events/${id}`).set('Authorization', demoted.auth).expect(403);
    });
  });

  describe('account input handling', () => {
    it('trims spaces around an email on register and login', async () => {
      const reg = await api()
        .post('/api/auth/register')
        .send({ name: 'Spacey', email: '  Spacey@Example.com ', password: 'password123' });
      expect(reg.status).toBe(201);
      expect(reg.body.user.email).toBe('spacey@example.com');
      await api().post('/api/auth/login').send({ email: ' spacey@example.com', password: 'password123' }).expect(200);
    });

    it('rejects passwords longer than bcrypt can fully check (72 bytes)', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({ name: 'Long', email: 'long@example.com', password: 'a'.repeat(73) });
      expect(res.status).toBe(400);
      expect(res.body.details[0].message).toBe('Password must be at most 72 characters');
    });

    it('rejects simultaneous sign-ups with the same email: exactly one succeeds', async () => {
      const body = { name: 'Twin', email: 'twin@example.com', password: 'password123' };
      const results = await Promise.all([1, 2, 3].map(() => api().post('/api/auth/register').send(body)));
      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    });
  });
});
