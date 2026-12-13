import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const admin = { id: 1, name: 'Kartik', email: 'k@example.com', role: 'ADMIN' };
const user = { ...admin, id: 8, role: 'USER' };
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
const list = { 'GET /api/events': { body: { events: [rock] } } };
const ticket = {
  ticketId: 'TKT-00AA11BB22CC33DD',
  userId: 8,
  userName: 'kartik2',
  userEmail: 'test@example.com',
  bookingId: 4,
  tierName: 'VIP',
  seat: null,
  status: 'confirmed',
  bookedAt: '2026-12-13T10:00:00.000Z',
};

async function openTickets(tickets) {
  fakeApi({ ...list, 'GET /api/events/1/tickets': { body: { tickets } } });
  renderApp('/', admin);
  await userEvent.click(await screen.findByRole('button', { name: 'View tickets' }));
  return within(screen.getByRole('dialog'));
}

describe('ticket IDs', () => {
  it('shows the admin each ticket with the user who booked it', async () => {
    const dialog = await openTickets([ticket]);

    const row = (await dialog.findByText(ticket.ticketId)).closest('tr');
    expect(row).toHaveTextContent('#8');
    expect(row).toHaveTextContent('kartik2');
    expect(row).toHaveTextContent('VIP');
    expect(row).toHaveTextContent('Confirmed');
  });

  it('says when no tickets have been booked', async () => {
    const dialog = await openTickets([]);

    expect(await dialog.findByText('No tickets booked yet.')).toBeInTheDocument();
  });

  it('shows a user the IDs of their booking', async () => {
    const booking = {
      id: 4,
      tickets: 2,
      totalPrice: 1000,
      status: 'confirmed',
      cancellable: true,
      bookedAt: ticket.bookedAt,
      ticketIds: ['TKT-1111111111111111', 'TKT-2222222222222222'],
      event: rock,
    };
    fakeApi({ 'GET /api/bookings/me': { body: { bookings: [booking] } } });
    renderApp('/bookings', user);

    expect(await screen.findByText('TKT-1111111111111111')).toBeInTheDocument();
    expect(screen.getByText('TKT-2222222222222222')).toBeInTheDocument();
  });
});
