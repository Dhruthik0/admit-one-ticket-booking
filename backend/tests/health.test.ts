import { describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/pool.js';
import { api } from './helpers.js';

describe('GET /api/health', () => {
  it('reports the API and database are up, and which instance answered', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up', instance: expect.any(String) });
  });

  it('answers 503 when the database is unreachable, so the load balancer stops routing here', async () => {
    vi.spyOn(pool, 'query').mockRejectedValueOnce(new Error('connection refused') as never);
    const res = await api().get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'unavailable', database: 'down' });
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await api().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Route not found');
  });
});

describe('hardening', () => {
  it('rejects request bodies over 10 kB with 413', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: 'a@b.co', password: 'x'.repeat(11_000) });
    expect(res.status).toBe(413);
    expect(res.body.error).toBe('Request body is too large');
  });

  it('does not advertise the server framework', async () => {
    const res = await api().get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('error handling', () => {
  it('answers malformed JSON bodies with a clear 400', async () => {
    const res = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Request body is not valid JSON');
  });
});
