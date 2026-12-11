import { TIME_ZONE } from './dates';

/** Indian rupees with lakh/crore grouping; paise are shown only when the amount has them. */
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', trailingZeroDisplay: 'stripIfInteger' });

export const formatMoney = (amount: number) => money.format(amount);

/** Dates are always shown in India Standard Time, Indian style ("Tue, 14 Dec, 9:00 pm"). */
const ist = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: TIME_ZONE, ...options });
const dateTime = ist({ weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const day = ist({ day: 'numeric' });
const month = ist({ month: 'short' });
const weekday = ist({ weekday: 'short' });
const time = ist({ hour: 'numeric', minute: '2-digit' });

/** Full date and time, labelled IST so visitors elsewhere aren't misled. */
export const formatDateTime = (iso: string) => `${dateTime.format(new Date(iso))} IST`;

/** Pieces for the big date block on a ticket, all in IST. */
export function dateParts(iso: string) {
  const d = new Date(iso);
  return { day: day.format(d), month: month.format(d), weekday: weekday.format(d), time: time.format(d) };
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Short, human-friendly booking reference shown to users (first block of the UUID). */
export const bookingRef = (id: string) => id.slice(0, 8).toUpperCase();
