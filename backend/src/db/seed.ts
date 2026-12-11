import bcrypt from 'bcryptjs';
import { migrate } from './migrate.js';
import { pool } from './pool.js';

/**
 * Creates the admin account (from ADMIN_EMAIL / ADMIN_PASSWORD), a demo user and
 * a set of demo events (prices in INR). Safe to run repeatedly.
 */
const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@example.com').toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@12345';

/** An ISO instant `days` from today at `hour`:00 India Standard Time (UTC+05:30, no DST). */
const at = (days: number, hour: number) => {
  const istToday = new Date(Date.now() + 330 * 60_000);
  return new Date(
    Date.UTC(istToday.getUTCFullYear(), istToday.getUTCMonth(), istToday.getUTCDate() + days, hour) - 330 * 60_000,
  ).toISOString();
};

// Made-up events at real Indian venues; prices in INR.
const demoEvents = [
  ['RAGA-NCPA', 'Ragas at Dusk: A Hindustani Classical Evening', 'Sitar and tabla in an intimate auditorium setting.', 'NCPA, Mumbai', 'concert', at(2, 19), 1200, 4],
  ['LAUGH-HKV', 'Laugh Riot: New Material Night', 'Five comics testing their sharpest new sets.', 'The Laugh Cellar, Hauz Khas, New Delhi', 'comedy', at(3, 21), 499, 60],
  ['SUFI-JAIPUR', 'Sufi Nights at the Lawns', 'Qawwali under the stars, with chai and kulhad snacks.', 'Albert Hall Lawns, Jaipur', 'concert', at(6, 20), 1499, 240],
  ['T20-MUMBAI', 'Mumbai Mavericks vs Chennai Chargers', 'The rivalry T20 night match of the season.', 'Wankhede Stadium, Mumbai', 'sports', at(10, 19), 899, 1200],
  ['TUGHLAQ-26', 'Tughlaq: A Modern Staging', "Girish Karnad's classic, staged in the round.", 'Prithvi Theatre, Mumbai', 'theatre', at(14, 19), 750, 180],
  ['DEVSUM-BLR', 'DevSummit Bengaluru', 'Two tracks on platform engineering and AI tooling.', 'Bangalore International Exhibition Centre', 'conference', at(21, 9), 7999, 400],
  ['AI-HYD', 'Applied AI Forum Hyderabad', 'Case studies from Indian teams shipping AI products.', 'HITEX Exhibition Centre, Hyderabad', 'conference', at(30, 10), 4999, 250],
  ['GOA-SUNSET', 'Sunset Sessions Goa', 'Three stages, food trucks and sunrise sets by the sea.', 'Vagator Beach, Goa', 'festival', at(45, 16), 3499, 5000],
  ['KOL-HALF', 'Kolkata Half Marathon: Grandstand Pass', 'Grandstand seating at the finish line.', 'Red Road, Kolkata', 'sports', at(60, 6), 299, 0],
  ['KATHAK-UTS', 'Kathak Utsav: An Evening of Dance', 'Solo and ensemble Kathak performances.', 'Kamani Auditorium, New Delhi', 'theatre', at(-3, 19), 599, 120],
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
