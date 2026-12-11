const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * A short "when" label for an event, counted in calendar days so that 8 AM
 * tomorrow reads "Tomorrow" even when it is under 24 hours away.
 * Returns '' for events more than a month out, where the date says enough.
 */
export function startsIn(iso: string, now = new Date()): string {
  const start = new Date(iso);
  if (start <= now) return 'Started';
  const days = Math.round((startOfDay(start).getTime() - startOfDay(now).getTime()) / 86_400_000);
  if (days === 0) return start.getHours() >= 17 ? 'Tonight' : 'Today';
  if (days === 1) return 'Tomorrow';
  return days <= 30 ? `In ${days} days` : '';
}
