import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, type SearchFilters } from '../api';
import { TicketCard } from '../components/TicketCard';
import { TicketSkeleton } from '../components/TicketSkeleton';
import { CATEGORY_STYLE } from '../lib/categories';
import { dayToIso } from '../lib/dates';
import { plural } from '../lib/format';
import { useTitle } from '../lib/useTitle';
import { CATEGORIES, type TicketEvent } from '../types';

const EMPTY = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };
type FormState = typeof EMPTY;

const toFilters = (f: FormState): SearchFilters => ({ ...f, from: dayToIso(f.from), to: dayToIso(f.to, true) });
const hasFilters = (f: FormState) => Object.values(f).some(Boolean);
/** Filters tucked inside the "Venue, dates and price" panel. */
const panelFilterCount = (f: FormState) => [f.venue, f.from, f.to, f.minPrice, f.maxPrice].filter(Boolean).length;

/** Catches mistakes the browser's own input checks can't, before we hit the API. */
function validate(f: FormState): string {
  if (f.minPrice && f.maxPrice && Number(f.minPrice) > Number(f.maxPrice)) return 'Min price must not be more than max price.';
  if (f.from && f.to && f.from > f.to) return 'The "To" date must be on or after the "From" date.';
  return '';
}

/** The home page: every upcoming event, with search and filters. */
export function EventsPage() {
  useTitle("What's on");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [applied, setApplied] = useState<FormState>(EMPTY);
  const [events, setEvents] = useState<TicketEvent[] | null>(null);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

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
    const problem = validate(next);
    setFormError(problem);
    setForm(next);
    if (!problem) setApplied(next);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    apply(form);
  }

  /** Errors propagate to the ticket's confirmation dialog; seat counts refresh either way. */
  async function book(event: TicketEvent, tickets: number) {
    try {
      return await api.book(event.id, tickets);
    } finally {
      load(applied);
    }
  }

  const activePanelFilters = panelFilterCount(applied);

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
          <summary className="cursor-pointer font-semibold text-ink-soft group-open:text-ink">
            Venue, dates and price
            {activePanelFilters > 0 && (
              <span className="ml-2 rounded-full bg-ultra px-2 py-0.5 text-xs text-white">{activePanelFilters} active</span>
            )}
          </summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label>
              <span className="label">Venue</span>
              <input className="field" value={form.venue} onChange={(e) => set('venue')(e.target.value)} />
            </label>
            <label>
              <span className="label">From (IST)</span>
              <input type="date" className="field" value={form.from} onChange={(e) => set('from')(e.target.value)} />
            </label>
            <label>
              <span className="label">To (IST)</span>
              <input type="date" className="field" min={form.from || undefined} value={form.to} onChange={(e) => set('to')(e.target.value)} />
            </label>
            <label>
              <span className="label">Min price (₹)</span>
              <input type="number" min="0" className="field" value={form.minPrice} onChange={(e) => set('minPrice')(e.target.value)} />
            </label>
            <label>
              <span className="label">Max price (₹)</span>
              <input type="number" min={form.minPrice || '0'} className="field" value={form.maxPrice} onChange={(e) => set('maxPrice')(e.target.value)} />
            </label>
          </div>
          {formError && (
            <p role="alert" className="mt-3 text-sm font-semibold text-marquee">
              {formError}
            </p>
          )}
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

      {events === null && <TicketSkeleton />}

      <div className="space-y-5">
        {events?.map((event) => (
          <TicketCard key={event.id} event={event} onBook={book} />
        ))}
      </div>
    </div>
  );
}
