import { pool } from '../db/pool.js';
import { conflict, notFound } from '../errors.js';
import type { EventInput, EventSearch, EventUpdate } from './events.schema.js';

export interface Event {
  id: string;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Selects an event row already shaped as the API's camelCase object. */
export const EVENT_COLUMNS = `
  e.id, e.code, e.name, e.description, e.venue, e.category,
  e.starts_at AS "startsAt", e.price, e.seats_available AS "seatsAvailable",
  e.created_at AS "createdAt", e.updated_at AS "updatedAt"`;

/** API field -> database column, for building partial updates safely. */
const COLUMN_FOR: Record<keyof EventInput, string> = {
  code: 'code',
  name: 'name',
  description: 'description',
  venue: 'venue',
  category: 'category',
  startsAt: 'starts_at',
  price: 'price',
  seatsAvailable: 'seats_available',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Throws 404 for ids that are not UUIDs, instead of letting Postgres raise a cast error. */
export function assertEventId(id: string): void {
  if (!UUID.test(id)) throw notFound('Event not found');
}

/** Maps the unique-violation on `events.code` to a readable 409. */
async function withUniqueCode<T>(code: string | undefined, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw conflict(`Event code "${code}" already exists`);
    throw err;
  }
}

export async function createEvent(input: EventInput): Promise<Event> {
  const fields = Object.keys(COLUMN_FOR) as (keyof EventInput)[];
  return withUniqueCode(input.code, async () => {
    const { rows } = await pool.query<Event>(
      `INSERT INTO events AS e (${fields.map((f) => COLUMN_FOR[f]).join(', ')})
       VALUES (${fields.map((_, i) => `$${i + 1}`).join(', ')})
       RETURNING ${EVENT_COLUMNS}`,
      fields.map((f) => input[f]),
    );
    return rows[0]!;
  });
}

/** Upcoming events only, soonest first. */
export async function listUpcomingEvents(): Promise<Event[]> {
  const { rows } = await pool.query<Event>(
    `SELECT ${EVENT_COLUMNS} FROM events e WHERE e.starts_at > now() ORDER BY e.starts_at, e.name`,
  );
  return rows;
}

/** Escapes LIKE wildcards so user input is matched literally. */
const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;

/**
 * Searches events with AND-combined filters. Without an explicit `from`,
 * only upcoming events are returned, matching the default listing.
 */
export async function searchEvents(query: EventSearch): Promise<Event[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    conditions.push(sql.replace('?', `$${params.length}`));
  };

  if (query.name) add('e.name ILIKE ?', likePattern(query.name));
  if (query.venue) add('e.venue ILIKE ?', likePattern(query.venue));
  if (query.category) add('e.category = ?', query.category);
  if (query.from) add('e.starts_at >= ?', query.from);
  else conditions.push('e.starts_at > now()');
  if (query.to) add('e.starts_at <= ?', query.to);
  if (query.minPrice !== undefined) add('e.price >= ?', query.minPrice);
  if (query.maxPrice !== undefined) add('e.price <= ?', query.maxPrice);

  const { rows } = await pool.query<Event>(
    `SELECT ${EVENT_COLUMNS} FROM events e WHERE ${conditions.join(' AND ')} ORDER BY e.starts_at, e.name`,
    params,
  );
  return rows;
}

export async function getEvent(id: string): Promise<Event> {
  assertEventId(id);
  const { rows } = await pool.query<Event>(`SELECT ${EVENT_COLUMNS} FROM events e WHERE e.id = $1`, [id]);
  if (!rows[0]) throw notFound('Event not found');
  return rows[0];
}

export async function updateEvent(id: string, changes: EventUpdate): Promise<Event> {
  assertEventId(id);
  const fields = Object.keys(changes) as (keyof EventInput)[];
  const assignments = fields.map((f, i) => `${COLUMN_FOR[f]} = $${i + 2}`);
  return withUniqueCode(changes.code, async () => {
    const { rows } = await pool.query<Event>(
      `UPDATE events e SET ${assignments.join(', ')}, updated_at = now()
       WHERE e.id = $1 RETURNING ${EVENT_COLUMNS}`,
      [id, ...fields.map((f) => changes[f])],
    );
    if (!rows[0]) throw notFound('Event not found');
    return rows[0];
  });
}

export async function addSeats(id: string, seats: number): Promise<Event> {
  assertEventId(id);
  const { rows } = await pool.query<Event>(
    `UPDATE events e SET seats_available = seats_available + $2, updated_at = now()
     WHERE e.id = $1 RETURNING ${EVENT_COLUMNS}`,
    [id, seats],
  );
  if (!rows[0]) throw notFound('Event not found');
  return rows[0];
}

/** Deleting an event also removes its bookings (ON DELETE CASCADE). */
export async function deleteEvent(id: string): Promise<void> {
  assertEventId(id);
  const { rowCount } = await pool.query('DELETE FROM events WHERE id = $1', [id]);
  if (!rowCount) throw notFound('Event not found');
}
