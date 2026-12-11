/** Ticket-shaped placeholders shown while a list loads. */
export function TicketSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-5" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="ticket flex animate-pulse flex-col gap-4 p-6 sm:flex-row" style={{ '--edge': 'var(--color-steel-deep)' } as React.CSSProperties}>
          <div className="h-16 w-14 rounded-lg bg-steel" />
          <div className="flex-1 space-y-3">
            <div className="h-3 w-32 rounded bg-steel" />
            <div className="h-6 w-2/3 rounded bg-steel" />
            <div className="h-3 w-40 rounded bg-steel" />
          </div>
          <div className="h-24 rounded-xl bg-steel sm:w-64" />
        </div>
      ))}
    </div>
  );
}
