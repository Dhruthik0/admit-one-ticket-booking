import { beforeEach, describe, expect, it } from 'vitest';
import { api, daysFromNow, eventPayload, insertEvent, resetDb, signUp } from './helpers.js';

describe('Events API', () => {
  let admin: string;
  let user: string;

  beforeEach(async () => {
    await resetDb();
    admin = (await signUp('ADMIN')).auth;
    user = (await signUp()).auth;
  });

  describe('authentication & authorization', () => {
    it('rejects requests without a token', async () => {
      const res = await api().get('/api/events');
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Authentication required');
    });

    it('rejects a tampered or malformed token', async () => {
      const res = await api().get('/api/events').set('Authorization', 'Bearer not.a.jwt');
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid or expired token');
    });

    it('forbids non-admins from creating, updating or deleting events', async () => {
      const id = await insertEvent();
      await api().post('/api/events').set('Authorization', user).send(eventPayload()).expect(403);
      await api().put(`/api/events/${id}`).set('Authorization', user).send({ name: 'x' }).expect(403);
      await api().delete(`/api/events/${id}`).set('Authorization', user).expect(403);
    });
  });

  describe('POST /api/events', () => {
    it('creates an event and returns it with an id', async () => {
      const payload = eventPayload({ code: 'ROCK-2027' });
      const res = await api().post('/api/events').set('Authorization', admin).send(payload);
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: expect.any(String),
        code: 'ROCK-2027',
        name: payload.name,
        venue: payload.venue,
        category: 'concert',
        price: 49.99,
        seatsAvailable: 100,
      });
      expect(new Date(res.body.startsAt).toISOString()).toBe(payload.startsAt);
    });

    it('normalises the event code to trimmed upper case', async () => {
      const res = await api()
        .post('/api/events')
        .set('Authorization', admin)
        .send(eventPayload({ code: '  jazz-01 ' }));
      expect(res.body.code).toBe('JAZZ-01');
    });

    it('rejects a duplicate event code with a clear 409, regardless of case', async () => {
      await api().post('/api/events').set('Authorization', admin).send(eventPayload({ code: 'DUP-1' })).expect(201);
      const res = await api().post('/api/events').set('Authorization', admin).send(eventPayload({ code: 'dup-1' }));
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Event code "DUP-1" already exists');
    });

    it('rejects creating an event that starts in the past', async () => {
      const res = await api()
        .post('/api/events')
        .set('Authorization', admin)
        .send(eventPayload({ startsAt: daysFromNow(-1) }));
      expect(res.status).toBe(400);
      expect(res.body.details[0]).toEqual({ field: 'startsAt', message: 'Event date must be in the future' });
    });

    it.each([
      ['unknown category', { category: 'circus' }],
      ['negative price', { price: -1 }],
      ['fractional seats', { seatsAvailable: 10.5 }],
      ['negative seats', { seatsAvailable: -3 }],
      ['invalid date', { startsAt: 'tomorrow-ish' }],
      ['empty name', { name: '' }],
    ])('rejects %s with 400', async (_label, override) => {
      const res = await api().post('/api/events').set('Authorization', admin).send(eventPayload(override));
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
    });
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events, soonest first', async () => {
      await insertEvent({ name: 'Later', startsAt: daysFromNow(20) });
      await insertEvent({ name: 'Past', startsAt: daysFromNow(-1) });
      await insertEvent({ name: 'Sooner', startsAt: daysFromNow(2) });

      const res = await api().get('/api/events').set('Authorization', user);
      expect(res.status).toBe(200);
      expect(res.body.map((e: { name: string }) => e.name)).toEqual(['Sooner', 'Later']);
    });
  });

  describe('GET /api/events/:id', () => {
    it('returns a single event, or 404 for an unknown / malformed id', async () => {
      const id = await insertEvent({ name: 'Solo' });
      expect((await api().get(`/api/events/${id}`).set('Authorization', user)).body.name).toBe('Solo');
      await api().get('/api/events/00000000-0000-0000-0000-000000000000').set('Authorization', user).expect(404);
      await api().get('/api/events/not-a-uuid').set('Authorization', user).expect(404);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('updates only the provided fields', async () => {
      const id = await insertEvent({ name: 'Old name', venue: 'Old venue' });
      const res = await api().put(`/api/events/${id}`).set('Authorization', admin).send({ name: 'New name', price: 10 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ name: 'New name', venue: 'Old venue', price: 10 });
    });

    it('rejects moving an event into the past', async () => {
      const id = await insertEvent();
      const res = await api().put(`/api/events/${id}`).set('Authorization', admin).send({ startsAt: daysFromNow(-2) });
      expect(res.status).toBe(400);
      expect(res.body.details[0].message).toBe('Event date must be in the future');
    });

    it("rejects changing the code to another event's code", async () => {
      await insertEvent({ code: 'TAKEN' });
      const id = await insertEvent({ code: 'MINE' });
      const res = await api().put(`/api/events/${id}`).set('Authorization', admin).send({ code: 'taken' });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Event code "TAKEN" already exists');
    });

    it('allows keeping its own code', async () => {
      const id = await insertEvent({ code: 'SAME' });
      await api().put(`/api/events/${id}`).set('Authorization', admin).send({ code: 'SAME', name: 'Renamed' }).expect(200);
    });

    it('returns 404 for an unknown event and 400 for invalid fields', async () => {
      await api()
        .put('/api/events/00000000-0000-0000-0000-000000000000')
        .set('Authorization', admin)
        .send({ name: 'x' })
        .expect(404);
      const id = await insertEvent();
      await api().put(`/api/events/${id}`).set('Authorization', admin).send({ price: 'free' }).expect(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('deletes an event', async () => {
      const id = await insertEvent();
      await api().delete(`/api/events/${id}`).set('Authorization', admin).expect(204);
      await api().get(`/api/events/${id}`).set('Authorization', user).expect(404);
    });

    it('returns 404 for an unknown event', async () => {
      await api().delete('/api/events/00000000-0000-0000-0000-000000000000').set('Authorization', admin).expect(404);
    });
  });
});
