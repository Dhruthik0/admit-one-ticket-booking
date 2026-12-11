import type { ReactNode } from 'react';
import { CATEGORY_STYLE } from '../lib/categories';
import { dateParts } from '../lib/format';
import type { Category } from '../types';

interface TicketProps {
  category: Category;
  startsAt: string;
  /** Left side: the event details. */
  children: ReactNode;
  /** Right side, past the perforation: price and actions. */
  stub: ReactNode;
  muted?: boolean;
}

/**
 * The visual shell shared by event and booking tickets: a coloured edge, a date
 * block, a perforated tear line with punched notches, and a stub.
 */
export function Ticket({ category, startsAt, children, stub, muted = false }: TicketProps) {
  const { color } = CATEGORY_STYLE[category];
  const date = dateParts(startsAt);
  return (
    <article
      className={`ticket relative flex flex-col sm:flex-row ${muted ? 'opacity-70 saturate-50' : ''}`}
      style={{ '--edge': color } as React.CSSProperties}
    >
      <div className="flex flex-1 gap-5 p-5 sm:p-6">
        <div className="w-14 shrink-0 text-center leading-none" aria-hidden="true">
          <div className="text-sm font-semibold" style={{ color }}>
            {date.month}
          </div>
          <div className="font-display text-5xl font-extrabold tracking-tight text-ink">{date.day}</div>
          <div className="mt-1 text-xs text-ink-soft">{date.weekday}</div>
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      <div className="perforation" aria-hidden="true" />
      <div className="flex flex-col justify-center gap-3 p-5 sm:w-64 sm:p-6">{stub}</div>
    </article>
  );
}
