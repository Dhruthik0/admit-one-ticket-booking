import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type SearchFilters } from '../api';
import { TicketCard } from '../components/TicketCard';
import { CATEGORY_STYLE } from '../lib/categories';
import { dayToIso } from '../lib/dates';
import { plural } from '../lib/format';
import { useToast } from '../toast';
import { CATEGORIES, type TicketEvent } from '../types';

const EMPTY = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };
type FormState = typeof EMPTY;

const toFilters = (f: FormState): SearchFilters => ({ ...f, from: dayToIso(f.from), to: dayToIso(f.to, true) });
const hasFilters = (f: FormState) => Object.values(f).some(Boolean);

/** The home page: every upcoming event, with search and filters. */
export function EventsPage() {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [applied, setApplied] = useState<FormState>(EMPTY);
  const [events, setEvents] = useState<TicketEvent[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async (filters: FormState) => {
    setError('');
    try {
      setEvents(hasFilters(filters) ? await api.searchEvents(toFilters(filters)) : await api.listEvents());
    } catch (err) {
      setError((err as Error).message);
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    load(applied);
  }, [applied, load]);

  const set = (key: keyof FormState) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const apply = (next: FormState) => {
    setForm(next);
    setApplied(next);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    setApplied(form);
  }

  async function book(event: TicketEvent, tickets: number) {
    try {
      const booking = await api.book(event.id, tickets);
      toast(`Booked ${plural(booking.tickets, 'ticket')} for ${event.name}`);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
    await load(applied);
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">What's on</h1>
        <p className="mt-2 text-ink-soft">
          {events === null
            ? 'Loading events…'
            : hasFilters(applied)
              ? `${plural(events.length, 'event')} match your search.`
              : `${plural(events.length, 'upcoming event')}, soonest first.`}
        </p>
      </header>

      <form onSubmit={submit} className="space-y-4" role="search" aria-label="Search events">
        <div className="flex gap-2">
          <label className="flex-1">
            <span className="sr-only">Event name</span>
            <input
              className="field"
              placeholder="Search by event name"
              value={form.name}
              onChange={(e) => set('name')(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-primary">
            Search
          </button>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
          {['', ...CATEGORIES].map((c) => {
            const active = applied.category === c;
            return (
              <button
                key={c || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => apply({ ...form, category: c })}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                  active ? 'bg-ink text-white' : 'bg-white text-ink-soft hover:text-ink'
                }`}
              >
                {c ? CATEGORY_STYLE[c as keyof typeof CATEGORY_STYLE].label : 'All'}
              </button>
            );
          })}
        </div>

        <details className="group rounded-2xl bg-white/60 px-4 py-3">
          <summary className="cursor-pointer font-semibold text-ink-soft group-open:text-ink">Venue, dates and price</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label>
              <span className="label">Venue</span>
              <input className="field" value={form.venue} onChange={(e) => set('venue')(e.target.value)} />
            </label>
            <label>
              <span className="label">From</span>
              <input type="date" className="field" value={form.from} onChange={(e) => set('from')(e.target.value)} />
            </label>
            <label>
              <span className="label">To</span>
              <input type="date" className="field" value={form.to} onChange={(e) => set('to')(e.target.value)} />
            </label>
            <label>
              <span className="label">Min price ($)</span>
              <input type="number" min="0" className="field" value={form.minPrice} onChange={(e) => set('minPrice')(e.target.value)} />
            </label>
            <label>
              <span className="label">Max price ($)</span>
              <input type="number" min="0" className="field" value={form.maxPrice} onChange={(e) => set('maxPrice')(e.target.value)} />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="submit" className="btn-primary">
              Apply filters
            </button>
            <button type="button" className="btn-quiet" onClick={() => apply(EMPTY)}>
              Clear all
            </button>
          </div>
        </details>
      </form>

      {error && (
        <p role="alert" className="rounded-xl bg-marquee/10 px-4 py-3 font-semibold text-marquee">
          {error}
        </p>
      )}

      {events?.length === 0 && !error && (
        <div className="rounded-2xl border-2 border-dashed border-steel-deep p-10 text-center">
          <p className="font-display text-xl font-bold">No events found</p>
          <p className="mt-1 text-ink-soft">Try a different name, category or date range.</p>
          {hasFilters(applied) && (
            <button type="button" className="btn-quiet mt-3" onClick={() => apply(EMPTY)}>
              Clear all filters
            </button>
          )}
        </div>
      )}

      <div className="space-y-5">
        {events?.map((event) => (
          <TicketCard key={event.id} event={event} onBook={book} />
        ))}
      </div>
    </div>
  );
}
