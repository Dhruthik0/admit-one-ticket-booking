import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicketCard } from './TicketCard';
import type { TicketEvent } from '../types';

const upcoming: TicketEvent = {
  id: 'e1',
  code: 'NEON-26',
  name: 'Neon Nights',
  description: 'Synthwave live',
  venue: 'Harbor Arena',
  category: 'concert',
  startsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
  price: 25,
  seatsAvailable: 4,
};

describe('TicketCard', () => {
  it('shows the event details and the price', () => {
    render(<TicketCard event={upcoming} onBook={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Neon Nights' })).toBeInTheDocument();
    expect(screen.getByText('Harbor Arena')).toBeInTheDocument();
    expect(screen.getByText('$25.00')).toBeInTheDocument();
    expect(screen.getByText('4 seats left')).toBeInTheDocument();
  });

  it('books the chosen number of tickets and shows the running total', async () => {
    const onBook = vi.fn().mockResolvedValue(undefined);
    render(<TicketCard event={upcoming} onBook={onBook} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add a ticket' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add a ticket' }));
    expect(screen.getByRole('button', { name: 'Book 3 tickets for $75.00' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Book 3 tickets for $75.00' }));
    expect(onBook).toHaveBeenCalledWith(upcoming, 3);
  });

  it('never lets the quantity go above the seats left or below 1', async () => {
    render(<TicketCard event={upcoming} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Remove a ticket' })).toBeDisabled();
    for (let i = 0; i < 6; i++) await userEvent.click(screen.getByRole('button', { name: 'Add a ticket' }));
    expect(screen.getByRole('button', { name: /Book 4 tickets/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a ticket' })).toBeDisabled();
  });

  it('disables booking when the event is sold out', () => {
    render(<TicketCard event={{ ...upcoming, seatsAvailable: 0 }} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('disables booking when the event has already started', () => {
    const started = { ...upcoming, startsAt: new Date(Date.now() - 60_000).toISOString() };
    render(<TicketCard event={started} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Already started' })).toBeDisabled();
  });
});
