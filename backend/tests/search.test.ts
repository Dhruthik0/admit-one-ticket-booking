import { beforeEach, describe, expect, it } from 'vitest';
import { api, daysFromNow, insertEvent, resetDb, signUp } from './helpers.js';

describe('GET /api/events/search', () => {
  let user: string;
  const search = async (query: Record<string, string | number>) => {
    const res = await api().get('/api/events/search').query(query).set('Authorization', user);
    return res;
  };
  const names = (res: { body: { name: string }[] }) => res.body.map((e) => e.name).sort();

  beforeEach(async () => {
    await resetDb();
    user = (await signUp()).auth;
    await insertEvent({ name: 'Jazz Under Stars', venue: 'Blue Hall', category: 'concert', price: 30, startsAt: daysFromNow(3) });
    await insertEvent({ name: 'DevSummit', venue: 'Expo Centre', category: 'conference', price: 250, startsAt: daysFromNow(15) });
    await insertEvent({ name: 'City Derby', venue: 'Blue Stadium', category: 'sports', price: 60, startsAt: daysFromNow(30) });
    await insertEvent({ name: 'Old Jazz Night', venue: 'Blue Hall', category: 'concert', price: 20, startsAt: daysFromNow(-2) });
  });

  it('requires authentication', async () => {
    await api().get('/api/events/search').expect(401);
  });

  it('returns all upcoming events when no filters are given', async () => {
    expect(names(await search({}))).toEqual(['City Derby', 'DevSummit', 'Jazz Under Stars']);
  });

  it('matches name case-insensitively and partially', async () => {
    expect(names(await search({ name: 'jAzZ' }))).toEqual(['Jazz Under Stars']);
  });

  it('treats LIKE wildcards in the search text literally', async () => {
    expect(names(await search({ name: '%' }))).toEqual([]);
  });

  it('filters by venue (partial) and category (exact)', async () => {
    expect(names(await search({ venue: 'blue' }))).toEqual(['City Derby', 'Jazz Under Stars']);
    expect(names(await search({ category: 'conference' }))).toEqual(['DevSummit']);
  });

  it('filters by an inclusive price range', async () => {
    expect(names(await search({ minPrice: 30, maxPrice: 60 }))).toEqual(['City Derby', 'Jazz Under Stars']);
  });

  it('filters by date range, including past events when "from" is in the past', async () => {
    expect(names(await search({ from: daysFromNow(10), to: daysFromNow(20) }))).toEqual(['DevSummit']);
    expect(names(await search({ from: daysFromNow(-5), to: daysFromNow(5) }))).toEqual(['Jazz Under Stars', 'Old Jazz Night']);
  });

  it('combines filters with AND', async () => {
    expect(names(await search({ venue: 'blue', maxPrice: 40 }))).toEqual(['Jazz Under Stars']);
  });

  it('returns results soonest first', async () => {
    const res = await search({});
    expect(res.body.map((e: { name: string }) => e.name)).toEqual(['Jazz Under Stars', 'DevSummit', 'City Derby']);
  });

  it.each([
    ['unknown category', { category: 'circus' }],
    ['non-numeric price', { minPrice: 'cheap' }],
    ['min price above max price', { minPrice: 100, maxPrice: 10 }],
    ['invalid date', { from: 'yesterday' }],
  ])('rejects %s with 400', async (_label, query) => {
    const res = await search(query);
    expect(res.status).toBe(400);
  });
});
