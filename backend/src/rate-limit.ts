import type { Request, RequestHandler } from 'express';
import { pool } from './db/pool.js';
import { tooManyRequests } from './errors.js';

export interface Limit {
  max: number;
  windowMs: number;
}

/** Every limit the API applies; see DEFAULT_LIMITS for the values in production. */
export interface RateLimits {
  /** All API traffic, per client IP. */
  api: Limit;
  /** Login attempts per client IP (credential stuffing across many accounts). */
  login: Limit;
  /** Login attempts per email address, from any IP (password guessing on one account). */
  loginPerAccount: Limit;
  /** Sign-ups per client IP. */
  register: Limit;
  /** Bookings and cancellations per signed-in user. */
  bookings: Limit;
}

const MINUTE = 60_000;

export const DEFAULT_LIMITS: RateLimits = {
  api: { max: 600, windowMs: MINUTE },
  login: { max: 50, windowMs: 15 * MINUTE },
  loginPerAccount: { max: 10, windowMs: 15 * MINUTE },
  register: { max: 10, windowMs: 60 * MINUTE },
  bookings: { max: 30, windowMs: MINUTE },
};

const OFF: Limit = { max: Infinity, windowMs: MINUTE };
export const NO_LIMITS: RateLimits = { api: OFF, login: OFF, loginPerAccount: OFF, register: OFF, bookings: OFF };

/**
 * One atomic upsert per request: starts a new window if the old one expired,
 * otherwise counts the hit. Row locking makes concurrent hits count exactly,
 * and because the counter lives in Postgres it is shared by every API instance.
 */
// ponytail: fixed window, so a client can fit up to 2x max around a window boundary; switch to a sliding window if that matters.
const HIT_SQL = `
  INSERT INTO rate_limits AS r (key, window_start, hits) VALUES ($1, now(), 1)
  ON CONFLICT (key) DO UPDATE SET
    window_start = CASE WHEN r.window_start <= now() - $2::int * interval '1 millisecond' THEN now() ELSE r.window_start END,
    hits         = CASE WHEN r.window_start <= now() - $2::int * interval '1 millisecond' THEN 1 ELSE r.hits + 1 END
  RETURNING hits,
    EXTRACT(EPOCH FROM (window_start + $2::int * interval '1 millisecond' - now()))::float8 AS "resetSeconds"`;

const waitText = (seconds: number) =>
  seconds < 120 ? `${seconds} second${seconds === 1 ? '' : 's'}` : `${Math.ceil(seconds / 60)} minutes`;

/**
 * Middleware that allows `limit.max` requests per window for each key that
 * `keyOf` returns; requests without a key (e.g. no email in the body) pass through.
 * Sets the IETF draft RateLimit-* headers, plus Retry-After when blocking.
 */
export function rateLimit(name: string, limit: Limit, keyOf: (req: Request) => string | undefined): RequestHandler {
  if (!Number.isFinite(limit.max)) return (_req, _res, next) => next();
  return async (req, res, next) => {
    const id = keyOf(req);
    if (!id) return next();
    const { rows } = await pool.query<{ hits: number; resetSeconds: number }>(HIT_SQL, [`${name}:${id}`, limit.windowMs]);
    const { hits, resetSeconds } = rows[0]!;
    const reset = Math.max(1, Math.ceil(resetSeconds));
    res.set({
      'RateLimit-Limit': String(limit.max),
      'RateLimit-Remaining': String(Math.max(0, limit.max - hits)),
      'RateLimit-Reset': String(reset),
    });
    if (hits <= limit.max) return next();
    res.set('Retry-After', String(reset));
    next(tooManyRequests(`Too many requests. Try again in ${waitText(reset)}.`));
  };
}

/** Removes counters for windows that ended long ago; run periodically by the server. */
export const pruneRateLimits = () => pool.query(`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);

export const byIp = (req: Request) => req.ip;
export const byEmailInBody = (req: Request) =>
  typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : undefined;
