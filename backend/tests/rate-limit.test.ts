import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { NO_LIMITS, type RateLimits } from '../src/rate-limit.js';
import { insertEvent, resetDb, signUp } from './helpers.js';

const MINUTE = 60_000;

/** An app behind a (simulated) load balancer: the client IP comes from X-Forwarded-For. */
const appWith = (limits: Partial<RateLimits>) => createApp({ limits: { ...NO_LIMITS, ...limits }, trustProxy: 1 });

const login = (app: ReturnType<typeof createApp>, ip: string, email = 'victim@example.com') =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password: 'wrong-password' });

describe('Rate limiting (shared through Postgres)', () => {
  beforeEach(resetDb);

  it('allows up to the limit, then answers 429 with Retry-After and a clear message', async () => {
    const app = appWith({ login: { max: 3, windowMs: MINUTE } });
    for (let i = 0; i < 3; i++) {
      const ok = await login(app, '203.0.113.1');
      expect(ok.status).toBe(401);
      expect(ok.headers['ratelimit-remaining']).toBe(String(2 - i));
    }
    const res = await login(app, '203.0.113.1');
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/^Too many requests\. Try again in \d+ seconds?\.$/);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(res.headers['retry-after'])).toBeLessThanOrEqual(60);
  });

  it('counts each client IP separately', async () => {
    const app = appWith({ login: { max: 1, windowMs: MINUTE } });
    await login(app, '203.0.113.1').expect(401);
    await login(app, '203.0.113.1').expect(429);
    await login(app, '203.0.113.2').expect(401);
  });

  it('shares counts between API instances, as needed behind a load balancer', async () => {
    const limits = { login: { max: 2, windowMs: MINUTE } };
    const instanceA = appWith(limits);
    const instanceB = appWith(limits);
    await login(instanceA, '203.0.113.9').expect(401);
    await login(instanceB, '203.0.113.9').expect(401);
    await login(instanceA, '203.0.113.9').expect(429);
    await login(instanceB, '203.0.113.9').expect(429);
  });

  it('counts concurrent requests exactly: no burst slips through', async () => {
    const app = appWith({ login: { max: 5, windowMs: MINUTE } });
    const results = await Promise.all(Array.from({ length: 15 }, () => login(app, '203.0.113.5')));
    expect(results.filter((r) => r.status !== 429)).toHaveLength(5);
  });

  it('opens up again once the window has passed', async () => {
    const app = appWith({ login: { max: 1, windowMs: MINUTE } });
    await login(app, '203.0.113.1').expect(401);
    await login(app, '203.0.113.1').expect(429);
    await pool.query(`UPDATE rate_limits SET window_start = now() - interval '2 minutes'`);
    await login(app, '203.0.113.1').expect(401);
  });

  it('limits guesses against one account even when they come from many IPs', async () => {
    const app = appWith({ loginPerAccount: { max: 2, windowMs: MINUTE } });
    await login(app, '198.51.100.1').expect(401);
    await login(app, '198.51.100.2').expect(401);
    await login(app, '198.51.100.3').expect(429);
    await login(app, '198.51.100.3', 'someone-else@example.com').expect(401);
  });

  it('limits sign-ups per IP', async () => {
    const app = appWith({ register: { max: 1, windowMs: MINUTE } });
    const register = (email: string) =>
      request(app).post('/api/auth/register').set('X-Forwarded-For', '192.0.2.7').send({ name: 'N', email, password: 'password123' });
    await register('one@example.com').expect(201);
    await register('two@example.com').expect(429);
  });

  it('limits bookings per signed-in user, not per IP', async () => {
    const app = appWith({ bookings: { max: 2, windowMs: MINUTE } });
    const alice = await signUp();
    const bob = await signUp();
    const id = await insertEvent({ seatsAvailable: 100 });
    const book = (auth: string) => request(app).post(`/api/events/${id}/book`).set('Authorization', auth).send({ tickets: 1 });
    await book(alice.auth).expect(201);
    await book(alice.auth).expect(201);
    await book(alice.auth).expect(429);
    await book(bob.auth).expect(201);
  });

  it('applies an overall per-IP limit to the whole API', async () => {
    const app = appWith({ api: { max: 2, windowMs: MINUTE } });
    const { auth } = await signUp();
    const list = () => request(app).get('/api/events').set('Authorization', auth).set('X-Forwarded-For', '192.0.2.50');
    await list().expect(200);
    await list().expect(200);
    await list().expect(429);
  });
});
