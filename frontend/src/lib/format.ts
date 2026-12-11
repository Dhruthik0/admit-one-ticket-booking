/** Indian rupees with lakh/crore grouping; paise are shown only when the amount has them. */
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', trailingZeroDisplay: 'stripIfInteger' });

export const formatMoney = (amount: number) => money.format(amount);

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Pieces for the big date block on a ticket. */
export function dateParts(iso: string) {
  const d = new Date(iso);
  return {
    day: d.getDate(),
    month: d.toLocaleString('en-US', { month: 'short' }),
    weekday: d.toLocaleString('en-US', { weekday: 'short' }),
    time: d.toLocaleString('en-US', { hour: 'numeric', minute: '2-digit' }),
  };
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Short, human-friendly booking reference shown to users (first block of the UUID). */
export const bookingRef = (id: string) => id.slice(0, 8).toUpperCase();
