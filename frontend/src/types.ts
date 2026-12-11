/** Shapes returned by the backend API. */

export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'comedy', 'festival', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface TicketEvent {
  id: string;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: 'CONFIRMED' | 'CANCELLED';
  bookedAt: string;
  cancelledAt: string | null;
  event: Pick<TicketEvent, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt' | 'price'>;
}
