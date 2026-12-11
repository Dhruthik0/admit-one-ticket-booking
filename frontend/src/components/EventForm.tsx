import { useState, type FormEvent } from 'react';
import type { EventFields } from '../api';
import { CATEGORY_STYLE } from '../lib/categories';
import { isoToLocalInput, localInputToIso } from '../lib/dates';
import { CATEGORIES, type TicketEvent } from '../types';

interface EventFormProps {
  /** When given, the form edits this event; otherwise it creates a new one. */
  event?: TicketEvent;
  onSubmit: (fields: EventFields) => Promise<void>;
  onCancel: () => void;
}

/** Create / edit form for admins. Server-side validation errors are shown inline. */
export function EventForm({ event, onSubmit, onCancel }: EventFormProps) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (key: string) => String(f.get(key) ?? '');
    setBusy(true);
    setError('');
    try {
      await onSubmit({
        code: text('code'),
        name: text('name'),
        description: text('description'),
        venue: text('venue'),
        category: text('category') as EventFields['category'],
        startsAt: localInputToIso(text('startsAt')),
        price: Number(text('price')),
        seatsAvailable: Number(text('seatsAvailable')),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-6 sm:p-6">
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
        <span className="label">Date and time</span>
        <input
          name="startsAt"
          type="datetime-local"
          required
          defaultValue={event && isoToLocalInput(event.startsAt)}
          className="field"
        />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Ticket price ($)</span>
        <input name="price" type="number" min="0" step="0.01" required defaultValue={event?.price} className="field" />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Seats available</span>
        <input name="seatsAvailable" type="number" min="0" step="1" required defaultValue={event?.seatsAvailable} className="field" />
      </label>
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
