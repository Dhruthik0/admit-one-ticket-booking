import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { api } from '../api';
import type { Booking } from '../types';
import { BookingsPage } from './BookingsPage';

vi.mock('../api', () => ({ api: { myBookings: vi.fn(), cancelBooking: vi.fn() } }));

const day = 86_400_000;
const make = (id: string, name: string, offsetDays: number, status: Booking['status'] = 'CONFIRMED'): Booking => ({
  id: `${id}0000000-0000-4000-8000-000000000000`,
  eventId: id,
  tickets: 2,
  totalPrice: 40,
  status,
  bookedAt: new Date(Date.now() - day).toISOString(),
  cancelledAt: status === 'CANCELLED' ? new Date().toISOString() : null,
  event: {
    id,
    code: id.toUpperCase(),
    name,
    venue: 'Hall',
    category: 'concert',
    startsAt: new Date(Date.now() + offsetDays * day).toISOString(),
    price: 20,
  },
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <BookingsPage />
    </MemoryRouter>,
  );

describe('BookingsPage', () => {
  beforeEach(() => {
    vi.mocked(api.myBookings).mockResolvedValue([
      make('a', 'Future Gig', 3),
      make('b', 'Old Gig', -3),
      make('c', 'Dropped Gig', 5, 'CANCELLED'),
    ]);
    vi.mocked(api.cancelBooking).mockResolvedValue(make('a', 'Future Gig', 3, 'CANCELLED'));
  });

  it('separates upcoming bookings from past and cancelled ones', async () => {
    renderPage();
    const upcoming = await screen.findByRole('region', { name: 'Upcoming' });
    const past = screen.getByRole('region', { name: 'Past and cancelled' });
    expect(within(upcoming).getByText('Future Gig')).toBeInTheDocument();
    expect(within(past).getByText('Old Gig')).toBeInTheDocument();
    expect(within(past).getByText('Dropped Gig')).toBeInTheDocument();
    expect(screen.getByText('2 tickets for 1 upcoming event.')).toBeInTheDocument();
  });

  it('only offers cancellation on upcoming confirmed bookings', async () => {
    renderPage();
    await screen.findByText('Future Gig');
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1);
  });

  it('confirms before cancelling and says how many tickets are released', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancel this booking?' });
    expect(dialog).toHaveTextContent('Your 2 tickets for Future Gig will be released');
    expect(api.cancelBooking).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));
    expect(api.cancelBooking).toHaveBeenCalledWith('a0000000-0000-4000-8000-000000000000');
  });
});
