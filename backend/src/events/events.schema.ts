import { z } from 'zod';

/** Generous real-world cap that also keeps sums far from Postgres INTEGER overflow. */
const MAX_SEATS_PER_CHANGE = 1_000_000;

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'comedy', 'festival', 'other'] as const;

/** Codes are compared case-insensitively, so we store them trimmed and upper-cased. */
const code = z
  .string()
  .trim()
  .min(2, 'Event code must be at least 2 characters')
  .max(32)
  .regex(/^[A-Za-z0-9-]+$/, 'Event code may only contain letters, digits and dashes')
  .transform((c) => c.toUpperCase());

export const eventSchema = z.object({
  code,
  name: z.string().trim().min(1, 'Name is required').max(150),
  description: z.string().trim().max(2000).default(''),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.enum(CATEGORIES),
  startsAt: z.iso
    .datetime({ offset: true, message: 'startsAt must be an ISO 8601 date-time' })
    .refine((iso) => new Date(iso) > new Date(), 'Event date must be in the future'),
  price: z
    .number()
    .min(0, 'Price cannot be negative')
    .max(1_000_000)
    .multipleOf(0.01, 'Price can have at most 2 decimal places'),
  seatsAvailable: z
    .number()
    .int('Seats must be a whole number')
    .min(0, 'Seats cannot be negative')
    .max(MAX_SEATS_PER_CHANGE, 'Seats cannot exceed 1,000,000'),
});

/**
 * For PUT: any subset of fields, but at least one. Seats are deliberately not
 * settable here: an absolute value from a stale admin screen would silently undo
 * bookings made in the meantime (a lost update). Seats change only through
 * atomic increments (add-seats) and decrements (booking).
 */
export const eventUpdateSchema = eventSchema
  .omit({ description: true, seatsAvailable: true })
  .extend({ description: z.string().trim().max(2000) })
  .partial()
  .extend({
    seatsAvailable: z.never({ error: 'Seats cannot be set on update; use POST /api/events/:id/add-seats' }).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const addSeatsSchema = z.object({
  seats: z
    .number({ error: 'seats must be a number' })
    .int('seats must be a whole number')
    .min(1, 'Add at least 1 seat')
    .max(MAX_SEATS_PER_CHANGE, 'You can add at most 1,000,000 seats at a time'),
});

export type EventInput = z.infer<typeof eventSchema>;
export type EventUpdate = z.infer<typeof eventUpdateSchema>;

/** Query strings send empty inputs as "", which we treat as "filter not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const searchSchema = z
  .object({
    name: optional(z.string().trim().max(150)),
    venue: optional(z.string().trim().max(150)),
    category: optional(z.enum(CATEGORIES)),
    from: optional(z.iso.datetime({ offset: true })),
    to: optional(z.iso.datetime({ offset: true })),
    minPrice: optional(z.coerce.number().min(0)),
    maxPrice: optional(z.coerce.number().min(0)),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  });

export type EventSearch = z.infer<typeof searchSchema>;
