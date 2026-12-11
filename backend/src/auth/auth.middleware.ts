import type { Request, RequestHandler } from 'express';
import { pool } from '../db/pool.js';
import { forbidden, unauthorized } from '../errors.js';
import { verifyToken, type Role, type TokenPayload } from './auth.service.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `authenticate` for every protected route. */
    user?: TokenPayload;
  }
}

/**
 * Requires a valid `Authorization: Bearer <jwt>` header and an account that still
 * exists. The role is read from the database, not the token, so a removed admin
 * loses access immediately instead of when the token expires.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  let payload: TokenPayload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(unauthorized('Invalid or expired token'));
  }
  const { rows } = await pool.query<{ role: Role }>('SELECT role FROM users WHERE id = $1', [payload.sub]);
  if (!rows[0]) return next(unauthorized('This account no longer exists'));
  req.user = { sub: payload.sub, role: rows[0].role };
  next();
};

/**
 * The user id from a valid bearer token, without touching the database; used to
 * key per-user rate limits. Returns undefined for missing or invalid tokens,
 * which `authenticate` then rejects.
 */
export function tokenSubject(req: Request): string | undefined {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) return undefined;
  try {
    return verifyToken(token).sub;
  } catch {
    return undefined;
  }
}

/** Must run after `authenticate`. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  next(req.user?.role === 'ADMIN' ? undefined : forbidden());
};

/** The authenticated user's id; only call on routes behind `authenticate`. */
export const currentUserId = (req: Request) => req.user!.sub;
