#!/usr/bin/env node
/**
 * Load test through the nginx load balancer (docker compose --profile app up).
 * Proves, against several API replicas sharing one database, that:
 *   1. requests are spread across replicas,
 *   2. concurrent bookings never oversell an event,
 *   3. rate limits are shared by all replicas.
 *
 * Usage: node scripts/load-test.mjs [baseUrl]   (default http://localhost:8080)
 * No dependencies; needs Node 18+.
 */
const BASE = (process.argv[2] ?? 'http://localhost:8080') + '/api';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'admin@example.com', password: process.env.ADMIN_PASSWORD ?? 'Admin@12345' };
const USERS = 5;
const BOOKINGS_PER_USER = 12;
const SEATS = 40;

const call = async (method, path, body, token) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const tally = (statuses) => statuses.reduce((acc, s) => ({ ...acc, [s]: (acc[s] ?? 0) + 1 }), {});
let failed = false;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failed = true;
};

// 1. Load balancing
const health = await Promise.all(Array.from({ length: 30 }, () => call('GET', '/health')));
const instances = tally(health.map((h) => h.body?.instance));
console.log('\nRequests per API replica:', instances);
check(Object.keys(instances).length > 1, `30 health checks were spread over ${Object.keys(instances).length} replicas`);

// 2. No overselling across replicas
const admin = (await call('POST', '/auth/login', ADMIN)).body?.token;
if (!admin) throw new Error('Admin login failed: is the stack seeded? (docker compose --profile app up)');
const event = (
  await call(
    'POST',
    '/events',
    {
      code: `LOAD-${Date.now() % 1e8}`,
      name: 'Load test event',
      venue: 'Test venue',
      category: 'other',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      price: 100,
      seatsAvailable: SEATS,
    },
    admin,
  )
).body;

const tokens = [];
for (let i = 1; i <= USERS; i++) {
  const creds = { email: `loadtest-${i}@example.com`, password: 'LoadTest@123' };
  let res = await call('POST', '/auth/login', creds);
  if (res.status === 401) res = await call('POST', '/auth/register', { name: `Load ${i}`, ...creds });
  if (!res.body?.token) throw new Error(`Could not sign in load user ${i}: ${res.status} ${JSON.stringify(res.body)}`);
  tokens.push(res.body.token);
}

const started = performance.now();
const bookings = await Promise.all(
  tokens.flatMap((t) => Array.from({ length: BOOKINGS_PER_USER }, () => call('POST', `/events/${event.id}/book`, { tickets: 1 }, t))),
);
const ms = Math.round(performance.now() - started);
const results = tally(bookings.map((b) => b.status));
const after = (await call('GET', `/events/${event.id}`, undefined, admin)).body;
console.log(`\n${bookings.length} concurrent bookings for ${SEATS} seats in ${ms} ms:`, results);
check(results[201] === SEATS, `exactly ${SEATS} bookings succeeded`);
check(results[409] === bookings.length - SEATS, `the other ${bookings.length - SEATS} were refused as sold out`);
check(after.seatsAvailable === 0, `seats available ended at ${after.seatsAvailable} (never negative)`);

// 3. Rate limits are shared by all replicas
const probe = { email: `ratelimit-probe-${Date.now()}@example.com`, password: 'wrong-password' };
const attempts = [];
for (let i = 0; i < 12; i++) attempts.push((await call('POST', '/auth/login', probe)).status);
console.log('\n12 wrong-password logins for one account:', tally(attempts));
check(attempts.slice(0, 10).every((s) => s === 401) && attempts.slice(10).every((s) => s === 429), 'attempts 11 and 12 were rate limited (limit is 10 per account), across replicas');

await call('DELETE', `/events/${event.id}`, undefined, admin);
console.log(failed ? '\nSome checks failed.' : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
