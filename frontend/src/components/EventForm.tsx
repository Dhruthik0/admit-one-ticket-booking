import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { EventFields } from '../api';
import { CATEGORY_STYLE } from '../lib/categories';
import { isoToLocalInput, localInputToIso } from '../lib/dates';
import { CATEGORIES, type TicketEvent } from '../types';

interface EventFormProps {
  /** When given, the form edits this event; otherwise it creates a new one. */
  event?: TicketEvent;
  /** Receives every field when creating, but only the changed fields when editing. */
  onSubmit: (fields: Partial<EventFields>) => Promise<void>;
  onCancel: () => void;
}

/** Create / edit form for admins. Server-side validation errors are shown inline. */
export function EventForm({ event, onSubmit, onCancel }: EventFormProps) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  // Earliest start for a new event: now, captured once when the form opens.
  const [minStart] = useState(() => isoToLocalInput(new Date().toISOString()));

  // Bring the form into view when it opens, e.g. after clicking Edit far down the list.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'start' });
    ref.current?.querySelector('input')?.focus({ preventScroll: true });
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (key: string) => String(f.get(key) ?? '');
    const fields: EventFields = {
      code: text('code').trim().toUpperCase(),
      name: text('name').trim(),
      description: text('description').trim(),
      venue: text('venue').trim(),
      category: text('category') as EventFields['category'],
      startsAt: localInputToIso(text('startsAt')),
      price: Number(text('price')),
      seatsAvailable: Number(text('seatsAvailable')),
    };
    // When editing, send only what changed: an event that already started can still be renamed
    // without resubmitting its (now past) date, which the API would reject.
    // Seats are never sent on edit: the API only changes them atomically via Add seats.
    const changes = event
      ? Object.fromEntries(
          Object.entries(fields).filter(([key, value]) =>
            key === 'seatsAvailable'
              ? false
              : key === 'startsAt'
                ? value !== new Date(event.startsAt).toISOString()
                : value !== event[key as keyof EventFields],
          ),
        )
      : fields;
    if (Object.keys(changes).length === 0) {
      setError('Nothing has changed yet.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit(changes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={ref} onSubmit={submit} className="scroll-mt-24 grid gap-4 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-6 sm:p-6">
      <h2 className="font-display text-2xl font-bold sm:col-span-6">{event ? `Edit ${event.name}` : 'New event'}</h2>
      <label className="sm:col-span-2">
        <span className="label">Event code</span>
        <input name="code" required defaultValue={event?.code} placeholder="JAZZ-0612" className="field" />
      </label>
      <label className="sm:col-span-4">
        <span className="label">Name</span>
        <input name="name" required defaultValue={event?.name} className="field" />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Category</span>
        <select name="category" required defaultValue={event?.category ?? 'concert'} className="field">
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_STYLE[c].label}
            </option>
          ))}
        </select>
      </label>
      <label className="sm:col-span-4">
        <span className="label">Venue</span>
        <input name="venue" required defaultValue={event?.venue} className="field" />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Date and time (IST)</span>
        <input
          name="startsAt"
          type="datetime-local"
          required
          defaultValue={event && isoToLocalInput(event.startsAt)}
          min={event ? undefined : minStart}
          className="field"
        />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Ticket price (₹)</span>
        <input name="price" type="number" min="0" max="1000000" step="0.01" required defaultValue={event?.price} className="field" />
      </label>
      <div className="sm:col-span-2">
        <label htmlFor="event-seats" className="label">
          Seats available
        </label>
        <input
          id="event-seats"
          name="seatsAvailable"
          type="number"
          min="0"
          max="1000000"
          step="1"
          required
          disabled={Boolean(event)}
          aria-describedby={event ? 'event-seats-hint' : undefined}
          defaultValue={event?.seatsAvailable}
          className="field disabled:bg-steel disabled:text-ink-soft"
        />
        {event && (
          <p id="event-seats-hint" className="mt-1.5 text-sm text-ink-soft">
            Use Add seats in the list to release more.
          </p>
        )}
      </div>
      <label className="sm:col-span-6">
        <span className="label">Description</span>
        <textarea name="description" rows={2} defaultValue={event?.description} className="field" />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-marquee/10 px-4 py-3 text-sm font-semibold text-marquee sm:col-span-6">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-6">
        <button type="submit" className="btn-primary" disabled={busy}>
          {event ? 'Save changes' : 'Create event'}
        </button>
        <button type="button" className="btn-quiet" onClick={onCancel}>
          Discard
        </button>
      </div>
    </form>
  );
}
