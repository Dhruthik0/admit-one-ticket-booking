import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Modal } from '../components/Modal';
import { Ticket } from '../components/Ticket';
import { TicketSkeleton } from '../components/TicketSkeleton';
import { canCancel } from '../lib/availability';
import { CATEGORY_STYLE } from '../lib/categories';
import { bookingRef, formatDateTime, formatMoney, plural } from '../lib/format';
import { startsIn } from '../lib/relative';
import { useTitle } from '../lib/useTitle';
import { useToast } from '../toast';
import type { Booking } from '../types';

/** The signed-in user's bookings: upcoming first, then past and cancelled. */
export function BookingsPage() {
  useTitle('My bookings');
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);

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
    setBusy(true);
    try {
      await api.cancelBooking(booking.id);
      toast(`Cancelled ${plural(booking.tickets, 'ticket')} for ${booking.event.name}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    setBusy(false);
    setCancelling(null);
    load();
  }

  const upcoming = bookings?.filter((b) => canCancel(b)) ?? [];
  const past = bookings?.filter((b) => !canCancel(b)) ?? [];
  const upcomingTickets = upcoming.reduce((sum, b) => sum + b.tickets, 0);
  const upcomingEvents = new Set(upcoming.map((b) => b.eventId)).size;

  const renderBooking = (b: Booking) => {
    const cancelled = b.status === 'CANCELLED';
    const when = startsIn(b.event.startsAt);
    return (
      <Ticket
        key={b.id}
        category={b.event.category}
        startsAt={b.event.startsAt}
        muted={!canCancel(b)}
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
            ) : canCancel(b) ? (
              <button type="button" className="btn-quiet self-start ring-1 ring-steel-deep" onClick={() => setCancelling(b)}>
                Cancel booking
              </button>
            ) : (
              <span className="text-sm font-semibold text-ink-soft">Event has started</span>
            )}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-3 text-sm">
          <span className="font-semibold" style={{ color: CATEGORY_STYLE[b.event.category].color }}>
            {CATEGORY_STYLE[b.event.category].label}
          </span>
          {!cancelled && when && when !== 'Started' && (
            <span className="rounded-full bg-steel px-2 py-0.5 text-xs font-semibold text-ink-soft">{when}</span>
          )}
        </div>
        <h3 className="mt-1 font-display text-xl font-bold leading-tight sm:text-2xl">{b.event.name}</h3>
        <p className="mt-1 text-ink-soft">
          {b.event.venue}, {formatDateTime(b.event.startsAt)}
        </p>
        <p className="mt-3 text-sm text-ink-soft">
          Booked {formatDateTime(b.bookedAt)}
          {b.cancelledAt && `, cancelled ${formatDateTime(b.cancelledAt)}`}
        </p>
        <p className="mt-1 text-xs text-ink-soft">Booking reference {bookingRef(b.id)}</p>
      </Ticket>
    );
  };

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">My bookings</h1>
        <p className="mt-2 text-ink-soft">
          {bookings === null
            ? 'Loading your bookings…'
            : upcoming.length
              ? `${plural(upcomingTickets, 'ticket')} for ${plural(upcomingEvents, 'upcoming event')}.`
              : 'No upcoming bookings.'}
        </p>
      </header>

      {bookings === null && <TicketSkeleton count={2} />}

      {bookings?.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-steel-deep p-10 text-center">
          <p className="font-display text-xl font-bold">No bookings yet</p>
          <p className="mt-1 text-ink-soft">Tickets you book will show up here.</p>
          <Link to="/" className="btn-primary mt-4 inline-block">
            Browse events
          </Link>
        </div>
      )}

      {upcoming.length > 0 && (
        <section aria-labelledby="upcoming-heading" className="space-y-5">
          <h2 id="upcoming-heading" className="font-display text-2xl font-bold">
            Upcoming
          </h2>
          {upcoming.map(renderBooking)}
        </section>
      )}

      {past.length > 0 && (
        <section aria-labelledby="past-heading" className="space-y-5">
          <h2 id="past-heading" className="font-display text-2xl font-bold text-ink-soft">
            Past and cancelled
          </h2>
          {past.map(renderBooking)}
        </section>
      )}

      {cancelling && (
        <Modal title="Cancel this booking?" onClose={() => !busy && setCancelling(null)}>
          <p className="mt-3 text-ink-soft">
            Your {plural(cancelling.tickets, 'ticket')} for {cancelling.event.name} will be released for others to book. This can't be
            undone.
          </p>
          <hr className="my-5 border-t-2 border-dashed border-steel-deep" />
          <div className="flex items-baseline justify-between">
            <span className="text-ink-soft">Booking reference</span>
            <span className="font-display text-lg font-bold">{bookingRef(cancelling.id)}</span>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="btn-danger" disabled={busy} onClick={() => cancel(cancelling)}>
              {busy ? 'Cancelling…' : 'Yes, cancel booking'}
            </button>
            <button type="button" className="btn-quiet" disabled={busy} onClick={() => setCancelling(null)} autoFocus>
              Keep booking
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
