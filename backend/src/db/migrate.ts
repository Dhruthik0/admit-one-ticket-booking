import { readFile } from 'node:fs/promises';
import { pool } from './pool.js';

/** Applies schema.sql to the configured database. */
export async function migrate(): Promise<void> {
  const sql = await readFile(new URL('../../src/db/schema.sql', import.meta.url), 'utf8');
  await pool.query(sql);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await migrate();
  await pool.end();
  console.log('Database schema is up to date.');
}
