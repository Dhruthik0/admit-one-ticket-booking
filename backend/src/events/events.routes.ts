import { Router } from 'express';
import { authenticate, requireAdmin } from '../auth/auth.middleware.js';
import { eventSchema, eventUpdateSchema } from './events.schema.js';
import * as events from './events.service.js';

export const eventsRouter = Router();
eventsRouter.use(authenticate);

eventsRouter.get('/', async (_req, res) => {
  res.json(await events.listUpcomingEvents());
});

eventsRouter.get('/:id', async (req, res) => {
  res.json(await events.getEvent(req.params.id));
});

eventsRouter.post('/', requireAdmin, async (req, res) => {
  res.status(201).json(await events.createEvent(eventSchema.parse(req.body)));
});

eventsRouter.put('/:id', requireAdmin, async (req, res) => {
  res.json(await events.updateEvent(req.params.id, eventUpdateSchema.parse(req.body)));
});

eventsRouter.delete('/:id', requireAdmin, async (req, res) => {
  await events.deleteEvent(req.params.id);
  res.status(204).end();
});
