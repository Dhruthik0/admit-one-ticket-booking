import type { Booking, TicketEvent } from '../types';

/** UI limit per booking so one click can't sweep a whole venue; the API enforces the real seat limit. */
export const MAX_TICKETS_PER_BOOKING = 10;

export type Availability = { open: true; maxTickets: number } | { open: false; reason: 'Sold out' | 'Already started' };

/** Mirrors the backend rules so the Book button is disabled before the user tries. */
export function bookingAvailability(event: TicketEvent, now = new Date()): Availability {
  if (new Date(event.startsAt) <= now) return { open: false, reason: 'Already started' };
  if (event.seatsAvailable <= 0) return { open: false, reason: 'Sold out' };
  return { open: true, maxTickets: Math.min(event.seatsAvailable, MAX_TICKETS_PER_BOOKING) };
}

/** A booking can be cancelled while it is confirmed and its event has not started. */
export function canCancel(booking: Booking, now = new Date()): boolean {
  return booking.status === 'CONFIRMED' && new Date(booking.event.startsAt) > now;
}
