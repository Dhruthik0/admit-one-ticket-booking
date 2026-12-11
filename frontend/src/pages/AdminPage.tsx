import { useCallback, useEffect, useState } from 'react';
import { api, type EventFields } from '../api';
import { EventForm } from '../components/EventForm';
import { Modal } from '../components/Modal';
import { CATEGORY_STYLE } from '../lib/categories';
import { formatDateTime, formatMoney, plural } from '../lib/format';
import { useTitle } from '../lib/useTitle';
import { useToast } from '../toast';
import type { TicketEvent } from '../types';

/** Includes past events, so admins can still find and tidy them up. */
const ALL_EVENTS = { from: '1970-01-01T00:00:00.000Z' };

type Editing = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; event: TicketEvent };

/** Admin console: create, edit, delete events and add seats. */
export function AdminPage() {
  useTitle('Manage events');
  const toast = useToast();
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [editing, setEditing] = useState<Editing>({ mode: 'closed' });
  const [deleting, setDeleting] = useState<TicketEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [seatsDraft, setSeatsDraft] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      api
        .searchEvents(ALL_EVENTS)
        .then(setEvents)
        .catch((err: Error) => toast(err.message, 'error')),
    [toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function save(fields: Partial<EventFields>) {
    if (editing.mode === 'edit') {
      const updated = await api.updateEvent(editing.event.id, fields);
      toast(`Saved changes to ${updated.name}`);
    } else {
      const created = await api.createEvent(fields as EventFields);
      toast(`Created ${created.name}`);
    }
    setEditing({ mode: 'closed' });
    load();
  }

  async function remove(event: TicketEvent) {
    setBusy(true);
    try {
      await api.deleteEvent(event.id);
      toast(`Deleted ${event.name}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    setBusy(false);
    setDeleting(null);
    load();
  }

  async function addSeats(event: TicketEvent) {
    const seats = Number(seatsDraft[event.id]);
    try {
      const updated = await api.addSeats(event.id, seats);
      toast(`Added ${plural(seats, 'seat')} to ${event.name}, ${updated.seatsAvailable} now available`);
      setSeatsDraft((d) => ({ ...d, [event.id]: '' }));
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    load();
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Manage events</h1>
          <p className="mt-2 text-ink-soft">{plural(events.length, 'event')}, including past ones.</p>
        </div>
        {editing.mode === 'closed' && (
          <button type="button" className="btn-primary" onClick={() => setEditing({ mode: 'create' })}>
            New event
          </button>
        )}
      </header>

      {editing.mode !== 'closed' && (
        <EventForm
          key={editing.mode === 'edit' ? editing.event.id : 'new'}
          event={editing.mode === 'edit' ? editing.event : undefined}
          onSubmit={save}
          onCancel={() => setEditing({ mode: 'closed' })}
        />
      )}

      <ul className="divide-y divide-steel-deep overflow-hidden rounded-2xl bg-white shadow-sm">
        {events.map((event) => {
          const past = new Date(event.startsAt) <= new Date();
          return (
            <li key={event.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 text-sm">
                  <span className="font-semibold" style={{ color: CATEGORY_STYLE[event.category].color }}>
                    {CATEGORY_STYLE[event.category].label}
                  </span>
                  <span className="text-ink-soft">{event.code}</span>
                  {past && <span className="font-semibold text-marquee">Started</span>}
                </div>
                <p className="font-display text-lg font-bold">{event.name}</p>
                <p className="text-sm text-ink-soft">
                  {event.venue}, {formatDateTime(event.startsAt)}, {formatMoney(event.price)}, {plural(event.seatsAvailable, 'seat')} left
                </p>
              </div>

              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addSeats(event);
                }}
              >
                <label>
                  <span className="sr-only">Seats to add to {event.name}</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    placeholder="Seats"
                    className="field w-24 py-2"
                    value={seatsDraft[event.id] ?? ''}
                    onChange={(e) => setSeatsDraft((d) => ({ ...d, [event.id]: e.target.value }))}
                  />
                </label>
                <button type="submit" className="btn-quiet ring-1 ring-steel-deep">
                  Add seats
                </button>
              </form>

              <div className="flex gap-2">
                <button type="button" className="btn-quiet" onClick={() => setEditing({ mode: 'edit', event })}>
                  Edit
                </button>
                <button type="button" className="btn-quiet text-marquee" onClick={() => setDeleting(event)}>
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {deleting && (
        <Modal title={`Delete ${deleting.name}?`} onClose={() => !busy && setDeleting(null)}>
          <p className="mt-3 text-ink-soft">
            This removes the event and every booking made for it. People who booked will no longer see it in My bookings. This
            can't be undone.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="btn-danger" disabled={busy} onClick={() => remove(deleting)}>
              {busy ? 'Deleting…' : 'Delete event'}
            </button>
            <button type="button" className="btn-quiet" disabled={busy} onClick={() => setDeleting(null)} autoFocus>
              Keep event
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
