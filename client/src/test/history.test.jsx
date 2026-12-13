import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const admin = { id: 1, name: 'Kartik', email: 'k@example.com', role: 'ADMIN' };
const past = {
  id: 1,
  code: 'OLD-1',
  name: 'Old Show',
  venue: 'City Arena',
  category: 'concert',
  startsAt: '2026-01-01T12:30:00.000Z',
  price: 500,
  seatsSold: 40,
  totalSeats: 100,
  revenue: 20000,
};
const history = (...events) => ({ 'GET /api/events/history': { body: { events } } });

describe('event history', () => {
  it('is reached from the menu and shows seats sold', async () => {
    fakeApi({ 'GET /api/events': { body: { events: [] } }, ...history(past) });
    renderApp('/', admin);

    await userEvent.click(screen.getByRole('link', { name: 'History' }));

    const row = (await screen.findByText('Old Show')).closest('tr');
    expect(row).toHaveTextContent('40 of 100');
    expect(row).toHaveTextContent('₹20,000');
  });

  it('opens the tickets of a past event', async () => {
    fakeApi({ ...history(past), 'GET /api/events/1/tickets': { body: { tickets: [] } } });
    renderApp('/history', admin);

    await userEvent.click(await screen.findByRole('button', { name: 'View tickets' }));

    expect(await within(screen.getByRole('dialog')).findByText('No tickets booked yet.')).toBeInTheDocument();
  });

  it('says when there is no history yet', async () => {
    fakeApi(history());
    renderApp('/history', admin);

    expect(await screen.findByText('No past events yet.')).toBeInTheDocument();
  });

  it('is not available to users', async () => {
    fakeApi({ 'GET /api/events': { body: { events: [] } } });
    renderApp('/history', { ...admin, role: 'USER' });

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'History' })).not.toBeInTheDocument();
  });
});
