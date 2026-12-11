import { readFile } from 'node:fs/promises';
import { pool } from './pool.js';

/** Arbitrary constant identifying our schema-migration lock. */
const MIGRATION_LOCK = 724_101;

/**
 * Applies schema.sql. Several API instances start at once behind the load
 * balancer, so an advisory lock makes them take turns: concurrent
 * CREATE TYPE / CREATE TABLE on an empty database would otherwise collide.
 */
export async function migrate(): Promise<void> {
  const sql = await readFile(new URL('../../src/db/schema.sql', import.meta.url), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await client.query(sql);
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK]).catch(() => {});
    client.release();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await migrate();
  await pool.end();
  console.log('Database schema is up to date.');
}
