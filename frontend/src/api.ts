import type { Booking, TicketEvent, User } from './types';

const SESSION_KEY = 'stub.session';

export interface Session {
  token: string;
  user: User;
}

export const loadSession = (): Session | null => JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
export const saveSession = (session: Session | null) =>
  session ? localStorage.setItem(SESSION_KEY, JSON.stringify(session)) : localStorage.removeItem(SESSION_KEY);

/** Fired when the API rejects our token, so the app can send the user back to sign in. */
export const SESSION_EXPIRED = 'stub:session-expired';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** JSON fetch against the backend; throws ApiError with the server's most specific message. */
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const session = loadSession();
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(session && { Authorization: `Bearer ${session.token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && session) window.dispatchEvent(new Event(SESSION_EXPIRED));
    throw new ApiError(res.status, data.details?.[0]?.message ?? data.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export type EventFields = Omit<TicketEvent, 'id'>;
export type SearchFilters = Partial<Record<'name' | 'venue' | 'category' | 'from' | 'to' | 'minPrice' | 'maxPrice', string>>;

export const api = {
  login: (email: string, password: string) => request<Session>('/auth/login', 'POST', { email, password }),
  register: (name: string, email: string, password: string) =>
    request<Session>('/auth/register', 'POST', { name, email, password }),

  listEvents: () => request<TicketEvent[]>('/events'),
  searchEvents: (filters: SearchFilters) => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
    return request<TicketEvent[]>(`/events/search?${params}`);
  },
  createEvent: (fields: EventFields) => request<TicketEvent>('/events', 'POST', fields),
  updateEvent: (id: string, fields: Partial<EventFields>) => request<TicketEvent>(`/events/${id}`, 'PUT', fields),
  deleteEvent: (id: string) => request<void>(`/events/${id}`, 'DELETE'),
  addSeats: (id: string, seats: number) => request<TicketEvent>(`/events/${id}/add-seats`, 'POST', { seats }),

  book: (eventId: string, tickets: number) => request<Booking>(`/events/${eventId}/book`, 'POST', { tickets }),
  myBookings: () => request<Booking[]>('/bookings/me'),
  cancelBooking: (id: string) => request<Booking>(`/bookings/${id}/cancel`, 'POST'),
};
