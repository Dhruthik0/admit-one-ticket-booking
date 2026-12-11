import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Ticket } from '../components/Ticket';
import { canCancel } from '../lib/availability';
import { CATEGORY_STYLE } from '../lib/categories';
import { formatDateTime, formatMoney, plural } from '../lib/format';
import { useToast } from '../toast';
import type { Booking } from '../types';

/** The signed-in user's bookings, with cancellation while still allowed. */
export function BookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api
        .myBookings()
        .then(setBookings)
        .catch((err: Error) => {
          toast(err.message, 'error');
          setBookings([]);
        }),
    [toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function cancel(booking: Booking) {
    try {
      await api.cancelBooking(booking.id);
      toast(`Cancelled ${plural(booking.tickets, 'ticket')} for ${booking.event.name}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    setConfirming(null);
    load();
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">My bookings</h1>
        <p className="mt-2 text-ink-soft">
          {bookings === null ? 'Loading your bookings…' : `${plural(bookings.length, 'booking')}, most recent first.`}
        </p>
      </header>

      {bookings?.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-steel-deep p-10 text-center">
          <p className="font-display text-xl font-bold">No bookings yet</p>
          <p className="mt-1 text-ink-soft">Tickets you book will show up here.</p>
          <Link to="/" className="btn-primary mt-4 inline-block">
            Browse events
          </Link>
        </div>
      )}

      <div className="space-y-5">
        {bookings?.map((b) => {
          const cancelled = b.status === 'CANCELLED';
          const cancellable = canCancel(b);
          return (
            <Ticket
              key={b.id}
              category={b.event.category}
              startsAt={b.event.startsAt}
              muted={cancelled}
              stub={
                <>
                  <div>
                    <div className="font-display text-2xl font-bold">{formatMoney(b.totalPrice)}</div>
                    <div className="text-sm text-ink-soft">
                      {plural(b.tickets, 'ticket')} at {formatMoney(b.totalPrice / b.tickets)}
                    </div>
                  </div>
                  {cancelled ? (
                    <span className="stamp self-start border-marquee text-marquee">Cancelled</span>
                  ) : confirming === b.id ? (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-danger" onClick={() => cancel(b)}>
                        Yes, cancel
                      </button>
                      <button type="button" className="btn-quiet" onClick={() => setConfirming(null)}>
                        Keep it
                      </button>
                    </div>
                  ) : cancellable ? (
                    <button type="button" className="btn-quiet self-start ring-1 ring-steel-deep" onClick={() => setConfirming(b.id)}>
                      Cancel booking
                    </button>
                  ) : (
                    <span className="text-sm font-semibold text-ink-soft">Event has started</span>
                  )}
                </>
              }
            >
              <div className="text-sm font-semibold" style={{ color: CATEGORY_STYLE[b.event.category].color }}>
                {CATEGORY_STYLE[b.event.category].label}
              </div>
              <h3 className="mt-1 font-display text-xl font-bold leading-tight sm:text-2xl">{b.event.name}</h3>
              <p className="mt-1 text-ink-soft">
                {b.event.venue}, {formatDateTime(b.event.startsAt)}
              </p>
              <p className="mt-3 text-sm text-ink-soft">
                Booked {formatDateTime(b.bookedAt)}
                {b.cancelledAt && `, cancelled ${formatDateTime(b.cancelledAt)}`}
              </p>
              <p className="mt-1 text-xs text-ink-soft">Booking ref {b.id.slice(0, 8).toUpperCase()}</p>
            </Ticket>
          );
        })}
      </div>
    </div>
  );
}
