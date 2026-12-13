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
const booking = (overrides) => ({
  id: 4,
  tickets: 2,
  status: 'confirmed',
  event: { id: 1 },
  ...overrides,
});

async function openBooking(bookings, event = rock) {
  const calls = fakeApi({
    'GET /api/events': { body: { events: [event] } },
    'GET /api/events/1/seats': { body: { tiers: [] } },
    'GET /api/bookings/me': { body: { bookings } },
    'POST /api/events/1/hold': { status: 201, body: { hold: { id: 9, totalPrice: 500, secondsLeft: 60 } } },
  });
  renderApp('/', user);
  await userEvent.click(await screen.findByRole('button', { name: /^(Book|Choose seats)$/ }));
  return { dialog: within(screen.getByRole('dialog')), calls };
}

describe('already booked notice', () => {
  it('tells the user how many tickets they have, and still lets them book', async () => {
    const { dialog, calls } = await openBooking([booking(), booking({ id: 5, tickets: 1 })]);

    expect(await dialog.findByRole('note')).toHaveTextContent(
      'You already have 3 tickets for this event',
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }));

    expect(calls.some((call) => call.method === 'POST')).toBe(true);
  });

  it('lists the seats already held on a seat map', async () => {
    const { dialog } = await openBooking(
      [booking({ seats: ['VIP A1', 'VIP A2'] })],
      { ...rock, seatingType: 'seatmap', tiers: [] },
    );

    expect(await dialog.findByRole('note')).toHaveTextContent('VIP A1, VIP A2');
  });

  it.each([
    ['cancelled bookings', booking({ status: 'cancelled' })],
    ['other events', booking({ event: { id: 2 } })],
  ])('ignores %s', async (_label, other) => {
    const { dialog, calls } = await openBooking([other]);

    await vi.waitFor(() => expect(calls.some((c) => c.path === '/api/bookings/me')).toBe(true));
    expect(dialog.queryByRole('note')).not.toBeInTheDocument();
  });
});
