import { bookingAvailability, canCancel } from './availability';
import type { Booking, TicketEvent } from '../types';

const now = new Date('2027-03-01T12:00:00Z');
const event = (overrides: Partial<TicketEvent> = {}): TicketEvent => ({
  id: 'e1',
  code: 'E1',
  name: 'Show',
  description: '',
  venue: 'Hall',
  category: 'concert',
  startsAt: '2027-03-05T19:00:00Z',
  price: 20,
  seatsAvailable: 10,
  ...overrides,
});

describe('bookingAvailability', () => {
  it('is open for an upcoming event with seats', () => {
    expect(bookingAvailability(event(), now)).toEqual({ open: true, maxTickets: 10 });
  });

  it('is closed with a reason when sold out', () => {
    expect(bookingAvailability(event({ seatsAvailable: 0 }), now)).toEqual({ open: false, reason: 'Sold out' });
  });

  it('is closed once the event has started, even with seats left', () => {
    expect(bookingAvailability(event({ startsAt: '2027-03-01T11:59:00Z' }), now)).toEqual({
      open: false,
      reason: 'Already started',
    });
  });

  it('caps a single booking at 10 tickets even when more seats remain', () => {
    expect(bookingAvailability(event({ seatsAvailable: 500 }), now)).toEqual({ open: true, maxTickets: 10 });
  });
});

describe('canCancel', () => {
  const booking = (overrides: Partial<Booking> = {}): Booking => ({
    id: 'b1',
    eventId: 'e1',
    tickets: 2,
    totalPrice: 40,
    status: 'CONFIRMED',
    bookedAt: '2027-02-01T10:00:00Z',
    cancelledAt: null,
    event: event(),
    ...overrides,
  });

  it('allows cancelling a confirmed booking for an upcoming event', () => {
    expect(canCancel(booking(), now)).toBe(true);
  });

  it('does not allow cancelling twice', () => {
    expect(canCancel(booking({ status: 'CANCELLED' }), now)).toBe(false);
  });

  it('does not allow cancelling after the event started', () => {
    expect(canCancel(booking({ event: event({ startsAt: '2027-02-28T19:00:00Z' }) }), now)).toBe(false);
  });
});
