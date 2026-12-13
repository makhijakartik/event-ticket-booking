import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const user = { id: 8, name: 'Asha', email: 'asha@example.com', role: 'USER' };
const rock = {
  id: 1,
  code: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  startsAt: '2099-06-01T12:30:00.000Z',
  price: 500,
  seatsAvailable: 100,
};
const hold = (secondsLeft = 60) => ({ id: 9, tickets: 1, totalPrice: 500, secondsLeft, ticketIds: [] });
const routes = (overrides) => ({
  'GET /api/events': { body: { events: [rock] } },
  'GET /api/bookings/me': { body: { bookings: [] } },
  'POST /api/events/1/hold': { status: 201, body: { hold: hold() } },
  'POST /api/bookings/9/pay': { body: { booking: { id: 9, ticketIds: ['TKT-AAAA'] } } },
  'POST /api/bookings/9/release': { status: 204 },
  ...overrides,
});

async function confirm(overrides) {
  const calls = fakeApi(routes(overrides));
  renderApp('/', user);
  await userEvent.click(await screen.findByRole('button', { name: 'Book' }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  return { calls, dialog: within(await screen.findByRole('dialog', { name: 'Payment' })) };
}
const posted = (calls, path) => calls.some((call) => call.method === 'POST' && call.path === path);

describe('simulated payment', () => {
  it('starts a countdown after Confirm, without booking yet', async () => {
    const { dialog, calls } = await confirm();

    expect(dialog.getByRole('timer')).toHaveTextContent('1:00');
    expect(dialog.getByRole('button', { name: 'Pay ₹500' })).toBeEnabled();
    expect(posted(calls, '/api/bookings/9/pay')).toBe(false);
  });

  it('confirms the booking when paid and shows the ticket IDs', async () => {
    const { dialog } = await confirm();

    await userEvent.click(dialog.getByRole('button', { name: 'Pay ₹500' }));

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument();
    expect(screen.getByText('TKT-AAAA')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Booked 1 ticket for Rock Night');
  });

  it('releases the hold when the payment is cancelled', async () => {
    const { dialog, calls } = await confirm();

    await userEvent.click(dialog.getByRole('button', { name: 'Cancel payment' }));

    expect(posted(calls, '/api/bookings/9/release')).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says when the time has run out', async () => {
    await confirm({ 'POST /api/events/1/hold': { status: 201, body: { hold: hold(1) } } });

    expect(await screen.findByText('Time is up', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument();
  });
});
