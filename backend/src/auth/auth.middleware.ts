import type { RequestHandler } from 'express';
import { forbidden, unauthorized } from '../errors.js';
import { verifyToken, type TokenPayload } from './auth.service.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `authenticate` for every protected route. */
    user?: TokenPayload;
  }
}

/** Requires a valid `Authorization: Bearer <jwt>` header. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(unauthorized('Invalid or expired token'));
  }
};

/** Must run after `authenticate`. */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  next(req.user?.role === 'ADMIN' ? undefined : forbidden());
};

/** The authenticated user's id; only call on routes behind `authenticate`. */
export const currentUserId = (req: Express.Request & { user?: TokenPayload }) => req.user!.sub;
