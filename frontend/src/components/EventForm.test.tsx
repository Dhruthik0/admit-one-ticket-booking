import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventForm } from './EventForm';
import type { TicketEvent } from '../types';

const existing: TicketEvent = {
  id: 'e1',
  code: 'RAGA-NCPA',
  name: 'Ragas at Dusk',
  description: '',
  venue: 'NCPA, Mumbai',
  category: 'concert',
  startsAt: '2027-03-05T13:30:00.000Z',
  price: 1200,
  seatsAvailable: 40,
};

describe('EventForm (editing)', () => {
  it('sends only the fields that changed', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EventForm event={existing} onSubmit={onSubmit} onCancel={vi.fn()} />);
    const name = screen.getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Ragas at Midnight');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Ragas at Midnight' });
  });

  it('does not allow editing seats directly, pointing to Add seats instead', () => {
    render(<EventForm event={existing} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText('Seats available')).toBeDisabled();
    expect(screen.getByText('Use Add seats in the list to release more.')).toBeInTheDocument();
  });

  it('says so when nothing has changed', async () => {
    const onSubmit = vi.fn();
    render(<EventForm event={existing} onSubmit={onSubmit} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Nothing has changed yet.');
  });
});
