import cors from 'cors';
import express from 'express';
import { authRouter } from './auth/auth.routes.js';
import { bookingsRouter } from './bookings/bookings.routes.js';
import { config } from './config.js';
import { errorHandler, notFound } from './errors.js';
import { eventsRouter } from './events/events.routes.js';

/** Builds the Express app without listening, so tests can drive it with supertest. */
export function createApp() {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api', bookingsRouter);

  app.use((_req, _res, next) => next(notFound('Route not found')));
  app.use(errorHandler);
  return app;
}
