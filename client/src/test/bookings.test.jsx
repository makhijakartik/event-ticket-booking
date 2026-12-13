import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const user = { id: 1, name: 'Asha', email: 'asha@example.com', role: 'USER' };
const booking = (overrides) => ({
  id: 1,
  tickets: 2,
  totalPrice: 1000,
  status: 'confirmed',
  cancellable: true,
  bookedAt: '2026-12-01T10:00:00.000Z',
  event: { id: 1, code: 'ROCK-1', name: 'Rock Night', venue: 'City Arena', startsAt: '2099-06-01T12:30:00.000Z' },
  ...overrides,
});
const mine = (...bookings) => ({ body: { bookings } });

describe('My Bookings page', () => {
  it('offers Cancel only on bookings that can still be cancelled', async () => {
    fakeApi({
      'GET /api/bookings/me': mine(
        booking(),
        booking({ id: 2, status: 'cancelled', cancellable: false }),
      ),
    });
    renderApp('/bookings', user);

    const [active, cancelled] = (await screen.findAllByRole('heading', { name: 'Rock Night' })).map(
      (heading) => heading.closest('li'),
    );
    expect(active).toHaveTextContent('₹1,000');
    expect(within(active).getByRole('button', { name: 'Cancel booking' })).toBeEnabled();
    expect(cancelled).toHaveTextContent('Cancelled');
    expect(within(cancelled).queryByRole('button')).not.toBeInTheDocument();
  });

  it('cancels after the user confirms, then refreshes', async () => {
    let cancelled = false;
    fakeApi({
      'GET /api/bookings/me': () =>
        mine(booking(cancelled ? { status: 'cancelled', cancellable: false } : {})),
      'POST /api/bookings/1/cancel': () => {
        cancelled = true;
        return { body: { booking: {} } };
      },
    });
    vi.stubGlobal('confirm', () => true);
    renderApp('/bookings', user);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));

    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
  });

  it('does nothing when the user declines', async () => {
    const calls = fakeApi({ 'GET /api/bookings/me': mine(booking()) });
    vi.stubGlobal('confirm', () => false);
    renderApp('/bookings', user);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));

    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
});
