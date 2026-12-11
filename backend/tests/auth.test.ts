import { beforeEach, describe, expect, it } from 'vitest';
import { api, resetDb } from './helpers.js';

const alice = { name: 'Alice', email: 'alice@example.com', password: 'password123' };

describe('Auth API', () => {
  beforeEach(resetDb);

  describe('POST /api/auth/register', () => {
    it('creates a user and returns a token without the password hash', async () => {
      const res = await api().post('/api/auth/register').send(alice);
      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({ name: 'Alice', email: 'alice@example.com', role: 'USER' });
      expect(res.body.user).not.toHaveProperty('passwordHash');
      expect(res.body.user).not.toHaveProperty('password_hash');
    });

    it('treats emails case-insensitively', async () => {
      await api().post('/api/auth/register').send(alice).expect(201);
      const res = await api()
        .post('/api/auth/register')
        .send({ ...alice, email: 'ALICE@example.com' });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already registered/i);
    });

    it('never lets a client self-assign the admin role', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({ ...alice, role: 'ADMIN' });
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('USER');
    });

    it.each([
      ['missing name', { email: 'a@b.co', password: 'password123' }],
      ['invalid email', { name: 'A', email: 'not-an-email', password: 'password123' }],
      ['short password', { name: 'A', email: 'a@b.co', password: 'short' }],
    ])('rejects %s with 400 and field details', async (_label, body) => {
      const res = await api().post('/api/auth/register').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
      expect(res.body.details.length).toBeGreaterThan(0);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await api().post('/api/auth/register').send(alice).expect(201);
    });

    it('returns a token for valid credentials', async () => {
      const res = await api().post('/api/auth/login').send({ email: alice.email, password: alice.password });
      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.email).toBe(alice.email);
    });

    it('rejects a wrong password with a generic 401', async () => {
      const res = await api().post('/api/auth/login').send({ email: alice.email, password: 'wrong-password' });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid email or password');
    });

    it('rejects an unknown email with the same generic 401', async () => {
      const res = await api().post('/api/auth/login').send({ email: 'ghost@example.com', password: 'password123' });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid email or password');
    });
  });
});
