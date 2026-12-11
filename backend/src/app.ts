import cors from 'cors';
import express from 'express';
import { hostname } from 'node:os';
import { tokenSubject } from './auth/auth.middleware.js';
import { authRouter } from './auth/auth.routes.js';
import { bookingsRouter } from './bookings/bookings.routes.js';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { errorHandler, notFound } from './errors.js';
import { eventsRouter } from './events/events.routes.js';
import { byEmailInBody, byIp, DEFAULT_LIMITS, rateLimit, type RateLimits } from './rate-limit.js';

interface AppOptions {
  limits?: RateLimits;
  /** See config.trustProxy. */
  trustProxy?: number | false;
}

/** Builds the Express app without listening, so tests can drive it with supertest. */
export function createApp({ limits = DEFAULT_LIMITS, trustProxy = config.trustProxy }: AppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '10kb' }));

  // Used by Docker and the load balancer, so it checks the database too and is not rate limited.
  app.get('/api/health', async (_req, res) => {
    const instance = hostname();
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'up', instance });
    } catch {
      res.status(503).json({ status: 'unavailable', database: 'down', instance });
    }
  });

  app.use('/api', rateLimit('api', limits.api, byIp));
  app.post('/api/auth/login', rateLimit('login', limits.login, byIp), rateLimit('login-account', limits.loginPerAccount, byEmailInBody));
  app.post('/api/auth/register', rateLimit('register', limits.register, byIp));
  app.post(['/api/events/:id/book', '/api/bookings/:id/cancel'], rateLimit('bookings', limits.bookings, tokenSubject));

  app.use('/api/auth', authRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api', bookingsRouter);

  app.use((_req, _res, next) => next(notFound('Route not found')));
  app.use(errorHandler);
  return app;
}
