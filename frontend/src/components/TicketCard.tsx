import { useState } from 'react';
import { bookingAvailability } from '../lib/availability';
import { CATEGORY_STYLE } from '../lib/categories';
import { dateParts, formatMoney, plural } from '../lib/format';
import type { TicketEvent } from '../types';
import { Ticket } from './Ticket';

interface TicketCardProps {
  event: TicketEvent;
  onBook: (event: TicketEvent, tickets: number) => Promise<void>;
}

/** An event on sale: details on the ticket, quantity stepper and Book button on the stub. */
export function TicketCard({ event, onBook }: TicketCardProps) {
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const availability = bookingAvailability(event);
  const max = availability.open ? availability.maxTickets : 1;
  const qty = Math.min(quantity, max);
  const category = CATEGORY_STYLE[event.category];
  const lowStock = event.seatsAvailable > 0 && event.seatsAvailable <= 10;

  async function book() {
    setBusy(true);
    try {
      await onBook(event, qty);
      setQuantity(1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Ticket
      category={event.category}
      startsAt={event.startsAt}
      stub={
        <>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-ink">{formatMoney(event.price)}</span>
            <span className="text-xs text-ink-soft">per ticket</span>
          </div>
          {availability.open ? (
            <>
              <div className="flex items-center justify-between rounded-full bg-steel p-1">
                <button
                  type="button"
                  className="stepper"
                  aria-label="Remove a ticket"
                  disabled={qty <= 1 || busy}
                  onClick={() => setQuantity(qty - 1)}
                >
                  −
                </button>
                <span className="font-semibold tabular-nums" aria-live="polite">
                  {plural(qty, 'ticket')}
                </span>
                <button
                  type="button"
                  className="stepper"
                  aria-label="Add a ticket"
                  disabled={qty >= max || busy}
                  onClick={() => setQuantity(qty + 1)}
                >
                  +
                </button>
              </div>
              <button type="button" className="btn-primary w-full" disabled={busy} onClick={book}>
                {busy ? 'Booking…' : `Book ${plural(qty, 'ticket')} for ${formatMoney(qty * event.price)}`}
              </button>
            </>
          ) : (
            <button type="button" className="btn-primary w-full" disabled>
              {availability.reason}
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold" style={{ color: category.color }}>
          {category.label}
        </span>
        <span className="text-ink-soft">{dateParts(event.startsAt).time}</span>
        <span className="text-ink-soft">{event.code}</span>
      </div>
      <h3 className="mt-1 font-display text-xl font-bold leading-tight text-ink sm:text-2xl">{event.name}</h3>
      <p className="mt-1 text-ink-soft">{event.venue}</p>
      {event.description && <p className="mt-3 max-w-prose text-sm text-ink-soft">{event.description}</p>}
      <p className={`mt-3 text-sm font-semibold ${lowStock ? 'text-marquee' : 'text-ink-soft'}`}>
        {event.seatsAvailable === 0 ? 'No seats left' : `${plural(event.seatsAvailable, 'seat')} left`}
      </p>
    </Ticket>
  );
}
