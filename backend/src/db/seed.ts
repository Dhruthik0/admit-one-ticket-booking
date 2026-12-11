import bcrypt from 'bcryptjs';
import { migrate } from './migrate.js';
import { pool } from './pool.js';

/**
 * Creates the admin account (from ADMIN_EMAIL / ADMIN_PASSWORD), a demo user and
 * a set of demo events (prices in INR). Safe to run repeatedly.
 */
const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@example.com').toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@12345';

const at = (days: number, hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

const demoEvents = [
  ['NEON-26', 'Neon Nights: Synthwave Live', 'Retro synths, lasers and a midnight skyline.', 'Harbor Arena', 'concert', at(6, 20), 1499, 240],
  ['DEVSUM-27', 'DevSummit 2027', 'Two tracks on platform engineering and AI tooling.', 'Expo Centre, Hall B', 'conference', at(21, 9), 7999, 400],
  ['DERBY-01', 'City Derby: Reds vs Blues', 'The rivalry match of the season.', 'Riverside Stadium', 'sports', at(10, 18), 899, 1200],
  ['HAMLET-RX', 'Hamlet, Reimagined', 'A modern-dress staging in the round.', 'The Old Vic Playhouse', 'theatre', at(14, 19), 1250, 180],
  ['LAUGH-LAB', 'Laugh Lab: New Material Night', 'Five comics testing their sharpest new sets.', 'The Cellar Club', 'comedy', at(3, 21), 499, 60],
  ['SOLSTICE', 'Solstice Open-Air Festival', 'Three stages, food trucks and sunrise sets.', 'Meadow Park', 'festival', at(45, 12), 3499, 5000],
  ['JAZZ-ROOF', 'Jazz on the Rooftop', 'An intimate quartet under the stars.', 'Skyline Terrace', 'concert', at(2, 20), 999, 4],
  ['AI-FORUM', 'Applied AI Forum', 'Case studies from teams shipping AI products.', 'Innovation Hub', 'conference', at(30, 10), 4999, 250],
  ['MARATHON', 'Harbor City Marathon', 'Spectator grandstand passes at the finish line.', 'Harbor Promenade', 'sports', at(60, 7), 299, 0],
  ['PHANTOM-S', 'The Phantom Suite', 'An orchestral evening of musical theatre classics.', 'Grand Opera House', 'theatre', at(-3, 19), 2199, 120],
] as const;

await migrate();
const hash = await bcrypt.hash(adminPassword, 10);
await pool.query(
  `INSERT INTO users (name, email, password_hash, role) VALUES ('Site Admin', $1, $2, 'ADMIN')
   ON CONFLICT (email) DO UPDATE SET role = 'ADMIN', password_hash = EXCLUDED.password_hash`,
  [adminEmail, hash],
);
await pool.query(
  `INSERT INTO users (name, email, password_hash) VALUES ('Demo User', 'demo@example.com', $1)
   ON CONFLICT (email) DO NOTHING`,
  [await bcrypt.hash('Demo@12345', 10)],
);
for (const e of demoEvents) {
  await pool.query(
    `INSERT INTO events (code, name, description, venue, category, starts_at, price, seats_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (code) DO NOTHING`,
    [...e],
  );
}
await pool.end();
console.log(`Seeded admin (${adminEmail}), demo@example.com and ${demoEvents.length} demo events.`);
