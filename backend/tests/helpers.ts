import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { NO_LIMITS } from '../src/rate-limit.js';

/** The app with rate limits off, so feature tests can make as many requests as they need. */
export const api = () => request(createApp({ limits: NO_LIMITS }));

/** Wipes all rows so each test starts from a clean database. */
export async function resetDb() {
  await pool.query('TRUNCATE bookings, events, users, rate_limits RESTART IDENTITY CASCADE');
}

let userCounter = 0;

/** Registers a user through the API and returns their token; promotes to admin when asked. */
export async function signUp(role: 'USER' | 'ADMIN' = 'USER') {
  const email = `user${++userCounter}-${Date.now()}@test.dev`;
  await api().post('/api/auth/register').send({ name: 'Test User', email, password: 'password123' }).expect(201);
  if (role === 'ADMIN') await pool.query(`UPDATE users SET role = 'ADMIN' WHERE email = $1`, [email]);
  const res = await api().post('/api/auth/login').send({ email, password: 'password123' }).expect(200);
  return { token: res.body.token as string, email, auth: `Bearer ${res.body.token}` };
}

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

let eventCounter = 0;

/** A valid event payload; override any field per test. */
export function eventPayload(overrides: Record<string, unknown> = {}) {
  return {
    code: `EVT-${++eventCounter}-${Date.now() % 100000}`,
    name: 'Neon Nights Live',
    description: 'An evening of synthwave.',
    venue: 'Harbor Arena',
    category: 'concert',
    startsAt: inDays(10),
    price: 49.99,
    seatsAvailable: 100,
    ...overrides,
  };
}

/** Inserts an event directly (bypassing the API), e.g. to create one that already started. */
export async function insertEvent(overrides: Record<string, unknown> = {}) {
  const e = eventPayload(overrides);
  const { rows } = await pool.query(
    `INSERT INTO events (code, name, venue, category, starts_at, price, seats_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [e.code, e.name, e.venue, e.category, e.startsAt, e.price, e.seatsAvailable],
  );
  return rows[0].id as string;
}

export const daysFromNow = inDays;

/** Reads seats straight from the database, to prove failed requests changed nothing. */
export const seatsOf = async (eventId: string) =>
  (await pool.query('SELECT seats_available FROM events WHERE id = $1', [eventId])).rows[0].seats_available as number;
export const closePool = () => pool.end();
