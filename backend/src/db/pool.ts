import pg from 'pg';
import { config } from '../config.js';

// NUMERIC columns arrive as strings by default; prices are small enough to be exact as JS numbers.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value) => Number(value));

/** Shared connection pool used by every repository. */
export const pool = new pg.Pool({ connectionString: config.databaseUrl });
