import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TicketCard } from './TicketCard';
import type { Booking, TicketEvent } from '../types';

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

const booking = (tickets: number): Booking => ({
  id: '8f3a2c1d-0000-4000-8000-000000000000',
  eventId: upcoming.id,
  tickets,
  totalPrice: tickets * upcoming.price,
  status: 'CONFIRMED',
  bookedAt: new Date().toISOString(),
  cancelledAt: null,
  event: upcoming,
});

const renderCard = (event: TicketEvent, onBook = vi.fn()) =>
  render(
    <MemoryRouter>
      <TicketCard event={event} onBook={onBook} />
    </MemoryRouter>,
  );

const addTickets = async (times: number) => {
  for (let i = 0; i < times; i++) await userEvent.click(screen.getByRole('button', { name: 'Add a ticket' }));
};

describe('TicketCard', () => {
  it('shows the event details, price and how soon it starts', () => {
    renderCard(upcoming);
    expect(screen.getByRole('heading', { name: 'Neon Nights' })).toBeInTheDocument();
    expect(screen.getByText('Harbor Arena')).toBeInTheDocument();
    expect(screen.getByText('₹25')).toBeInTheDocument();
    expect(screen.getByText('Only 4 seats left')).toBeInTheDocument();
    expect(screen.getByText('In 5 days')).toBeInTheDocument();
  });

  it('asks for confirmation with a full summary before booking anything', async () => {
    const onBook = vi.fn();
    renderCard(upcoming, onBook);
    await addTickets(2);
    await userEvent.click(screen.getByRole('button', { name: 'Book 3 tickets for ₹75' }));

    const dialog = screen.getByRole('dialog', { name: 'Confirm your booking' });
    expect(within(dialog).getByText('Neon Nights')).toBeInTheDocument();
    expect(within(dialog).getByText('Harbor Arena')).toBeInTheDocument();
    expect(within(dialog).getByText('3 × ₹25')).toBeInTheDocument();
    expect(within(dialog).getByText('₹75')).toBeInTheDocument();
    expect(onBook).not.toHaveBeenCalled();
  });

  it('books only after the user confirms, then shows the booking reference', async () => {
    const onBook = vi.fn().mockResolvedValue(booking(3));
    renderCard(upcoming, onBook);
    await addTickets(2);
    await userEvent.click(screen.getByRole('button', { name: /^Book 3 tickets/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(onBook).toHaveBeenCalledWith(upcoming, 3);
    const dialog = screen.getByRole('dialog', { name: "You're booked" });
    expect(within(dialog).getByText('8F3A2C1D')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'View my bookings' })).toHaveAttribute('href', '/bookings');
  });

  it('books once even if Confirm is double-clicked', async () => {
    let resolve!: (b: Booking) => void;
    const onBook = vi.fn(() => new Promise<Booking>((r) => (resolve = r)));
    renderCard(upcoming, onBook);
    await userEvent.click(screen.getByRole('button', { name: /^Book 1 ticket/ }));
    await userEvent.dblClick(screen.getByRole('button', { name: 'Confirm booking' }));
    expect(onBook).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Booking…' })).toBeDisabled();
    resolve(booking(1));
    expect(await screen.findByRole('dialog', { name: "You're booked" })).toBeInTheDocument();
  });

  it('lets the user back out of the confirmation without booking', async () => {
    const onBook = vi.fn();
    renderCard(upcoming, onBook);
    await userEvent.click(screen.getByRole('button', { name: /^Book 1 ticket/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onBook).not.toHaveBeenCalled();
  });

  it('keeps the confirmation open and explains the problem when booking fails', async () => {
    const onBook = vi.fn().mockRejectedValue(new Error('Only 2 seats available'));
    renderCard(upcoming, onBook);
    await userEvent.click(screen.getByRole('button', { name: /^Book 1 ticket/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('Only 2 seats available');
  });

  it('never lets the quantity go above the seats left or below 1', async () => {
    renderCard(upcoming);
    expect(screen.getByRole('button', { name: 'Remove a ticket' })).toBeDisabled();
    await addTickets(6);
    expect(screen.getByRole('button', { name: /Book 4 tickets/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a ticket' })).toBeDisabled();
  });

  it('explains the per-booking limit once the user reaches it', async () => {
    renderCard({ ...upcoming, seatsAvailable: 200 });
    expect(screen.queryByText('Max 10 per booking')).not.toBeInTheDocument();
    await addTickets(9);
    expect(screen.getByText('Max 10 per booking')).toBeInTheDocument();
  });

  it('disables booking when the event is sold out', () => {
    renderCard({ ...upcoming, seatsAvailable: 0 });
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('disables booking when the event has already started', () => {
    renderCard({ ...upcoming, startsAt: new Date(Date.now() - 60_000).toISOString() });
    expect(screen.getByRole('button', { name: 'Already started' })).toBeDisabled();
  });
});
