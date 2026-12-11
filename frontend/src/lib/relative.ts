import { istDayNumber, istHour } from './dates';

/**
 * A short "when" label for an event, counted in IST calendar days so that 8 AM
 * tomorrow reads "Tomorrow" even when it is under 24 hours away.
 * Returns '' for events more than a month out, where the date says enough.
 */
export function startsIn(iso: string, now = new Date()): string {
  const start = new Date(iso);
  if (start <= now) return 'Started';
  const days = istDayNumber(start) - istDayNumber(now);
  if (days === 0) return istHour(start) >= 17 ? 'Tonight' : 'Today';
  if (days === 1) return 'Tomorrow';
  return days <= 30 ? `In ${days} days` : '';
}
