import { Router } from 'express';
import { authenticate, currentUserId } from '../auth/auth.middleware.js';
import { bookTickets, bookTicketsSchema, cancelBooking, listUserBookings } from './bookings.service.js';

/** Mounted at /api; each route opts into `authenticate` so unknown /api paths still 404. */
export const bookingsRouter = Router();

bookingsRouter.post('/events/:id/book', authenticate, async (req, res) => {
  const { tickets } = bookTicketsSchema.parse(req.body);
  res.status(201).json(await bookTickets(currentUserId(req), req.params.id as string, tickets));
});

bookingsRouter.get('/bookings/me', authenticate, async (req, res) => {
  res.json(await listUserBookings(currentUserId(req)));
});

bookingsRouter.post('/bookings/:id/cancel', authenticate, async (req, res) => {
  res.json(await cancelBooking(currentUserId(req), req.params.id as string));
});
