import { useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingAvailability, MAX_TICKETS_PER_BOOKING } from '../lib/availability';
import { CATEGORY_STYLE } from '../lib/categories';
import { bookingRef, dateParts, formatDateTime, formatMoney, plural } from '../lib/format';
import { startsIn } from '../lib/relative';
import type { Booking, TicketEvent } from '../types';
import { Modal } from './Modal';
import { Ticket } from './Ticket';

interface TicketCardProps {
  event: TicketEvent;
  /** Books the tickets; rejects with a user-facing message on failure. */
  onBook: (event: TicketEvent, tickets: number) => Promise<Booking>;
}

type Step = { name: 'browsing' } | { name: 'confirming'; error?: string } | { name: 'booking' } | { name: 'booked'; booking: Booking };

/**
 * An event on sale. Book opens a confirmation summary; nothing is booked until
 * the user confirms, and the result (reference or error) is shown in place.
 */
export function TicketCard({ event, onBook }: TicketCardProps) {
  const [quantity, setQuantity] = useState(1);
  const [step, setStep] = useState<Step>({ name: 'browsing' });
  const availability = bookingAvailability(event);
  const max = availability.open ? availability.maxTickets : 1;
  const qty = Math.min(quantity, max);
  const category = CATEGORY_STYLE[event.category];
  const lowStock = event.seatsAvailable > 0 && event.seatsAvailable <= 10;
  const when = startsIn(event.startsAt);
  const soon = when === 'Today' || when === 'Tonight' || when === 'Tomorrow';
  const atBookingLimit = qty === MAX_TICKETS_PER_BOOKING && event.seatsAvailable > MAX_TICKETS_PER_BOOKING;

  async function confirm() {
    setStep({ name: 'booking' });
    try {
      const booking = await onBook(event, qty);
      setStep({ name: 'booked', booking });
    } catch (err) {
      setStep({ name: 'confirming', error: (err as Error).message });
    }
  }

  function close() {
    if (step.name === 'booking') return; // don't abandon an in-flight request
    if (step.name === 'booked') setQuantity(1);
    setStep({ name: 'browsing' });
  }

  return (
    <>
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
                    disabled={qty <= 1}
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
                    disabled={qty >= max}
                    onClick={() => setQuantity(qty + 1)}
                  >
                    +
                  </button>
                </div>
                {atBookingLimit && <p className="-mt-1 text-center text-xs text-ink-soft">Max {MAX_TICKETS_PER_BOOKING} per booking</p>}
                <button type="button" className="btn-primary w-full" onClick={() => setStep({ name: 'confirming' })}>
                  Book {plural(qty, 'ticket')} for {formatMoney(qty * event.price)}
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
          <span className="text-ink-soft">{dateParts(event.startsAt).time} IST</span>
          {when && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${soon ? 'bg-ultra text-white' : 'bg-steel text-ink-soft'}`}>
              {when}
            </span>
          )}
        </div>
        <h3 className="mt-1 font-display text-xl font-bold leading-tight text-ink sm:text-2xl">{event.name}</h3>
        <p className="mt-1 text-ink-soft">{event.venue}</p>
        {event.description && <p className="mt-3 max-w-prose text-sm text-ink-soft">{event.description}</p>}
        <p className={`mt-3 text-sm font-semibold ${lowStock ? 'text-marquee' : 'text-ink-soft'}`}>
          {event.seatsAvailable === 0
            ? 'No seats left'
            : lowStock
              ? `Only ${plural(event.seatsAvailable, 'seat')} left`
              : `${plural(event.seatsAvailable, 'seat')} left`}
        </p>
        <p className="mt-1 text-xs text-ink-soft">Event code {event.code}</p>
      </Ticket>

      {(step.name === 'confirming' || step.name === 'booking') && (
        <Modal title="Confirm your booking" onClose={close}>
          <p className="mt-4 font-display text-lg font-bold">{event.name}</p>
          <p className="text-ink-soft">{event.venue}</p>
          <p className="text-ink-soft">{formatDateTime(event.startsAt)}</p>
          <hr className="my-5 border-t-2 border-dashed border-steel-deep" />
          <dl className="space-y-2">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Tickets</dt>
              <dd className="font-semibold tabular-nums">
                {qty} × {formatMoney(event.price)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="font-semibold">Total</dt>
              <dd className="font-display text-3xl font-extrabold tabular-nums">{formatMoney(qty * event.price)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-ink-soft">You can cancel from My bookings any time before the event starts.</p>
          {step.name === 'confirming' && step.error && (
            <p role="alert" className="mt-4 rounded-xl bg-marquee/10 px-4 py-3 text-sm font-semibold text-marquee">
              {step.error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={step.name === 'booking'} onClick={confirm} autoFocus>
              {step.name === 'booking' ? 'Booking…' : 'Confirm booking'}
            </button>
            <button type="button" className="btn-quiet" disabled={step.name === 'booking'} onClick={close}>
              Go back
            </button>
          </div>
        </Modal>
      )}

      {step.name === 'booked' && (
        <Modal title="You're booked" onClose={close}>
          <p className="mt-2 text-ink-soft">
            {plural(step.booking.tickets, 'ticket')} for {event.name}, {formatDateTime(event.startsAt)}.
          </p>
          <hr className="my-5 border-t-2 border-dashed border-steel-deep" />
          <div className="flex items-baseline justify-between">
            <span className="text-ink-soft">Booking reference</span>
            <span className="font-display text-2xl font-extrabold tracking-wide">{bookingRef(step.booking.id)}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-ink-soft">Paid</span>
            <span className="font-semibold tabular-nums">{formatMoney(step.booking.totalPrice)}</span>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/bookings" className="btn-primary">
              View my bookings
            </Link>
            <button type="button" className="btn-quiet" onClick={close} autoFocus>
              Done
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
