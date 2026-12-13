import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const admin = { id: 1, name: 'Kartik', email: 'k@example.com', role: 'ADMIN' };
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
const click = (name) => userEvent.click(screen.getByRole('button', { name }));

describe('admin controls', () => {
  it('are hidden from ordinary users', async () => {
    fakeApi(list);
    renderApp('/', { ...admin, role: 'USER' });

    await screen.findByRole('heading', { name: 'Rock Night' });
    expect(screen.queryByRole('button', { name: 'Add event' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('adds an event', async () => {
    const calls = fakeApi({ ...list, 'POST /api/events': { status: 201, body: { event: rock } } });
    renderApp('/', admin);

    await userEvent.click(await screen.findByRole('button', { name: 'Add event' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Event code'), 'jazz-1');
    await userEvent.type(dialog.getByLabelText('Name'), 'Jazz Night');
    await userEvent.type(dialog.getByLabelText('Venue'), 'Blue Hall');
    await userEvent.type(dialog.getByLabelText('Date and time'), '2099-07-01T19:00');
    await userEvent.type(dialog.getByLabelText('Ticket price (₹)'), '750');
    await userEvent.type(dialog.getByLabelText('Seats available'), '60');
    await userEvent.click(dialog.getByRole('button', { name: 'Save event' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Event added');
    expect(calls.find((c) => c.method === 'POST').body).toEqual({
      code: 'jazz-1',
      name: 'Jazz Night',
      venue: 'Blue Hall',
      category: 'concert',
      startsAt: new Date('2099-07-01T19:00').toISOString(),
      price: 750,
      seatsAvailable: 60,
      seatingType: 'general',
    });
  });

  it('edits an event without sending the seat count', async () => {
    const calls = fakeApi({ ...list, 'PUT /api/events/1': { body: { event: rock } } });
    renderApp('/', admin);

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByLabelText('Seats available')).not.toBeInTheDocument();
    await userEvent.clear(dialog.getByLabelText('Name'));
    await userEvent.type(dialog.getByLabelText('Name'), 'Metal Night');
    await userEvent.click(dialog.getByRole('button', { name: 'Save event' }));

    const sent = calls.find((c) => c.method === 'PUT').body;
    expect(sent).toMatchObject({ name: 'Metal Night', startsAt: rock.startsAt });
    expect(sent).not.toHaveProperty('seatsAvailable');
  });

  it('adds seats', async () => {
    const calls = fakeApi({ ...list, 'POST /api/events/1/add-seats': { body: { event: rock } } });
    renderApp('/', admin);

    await userEvent.click(await screen.findByRole('button', { name: 'Add seats' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Seats to add'), '50');
    await userEvent.click(dialog.getByRole('button', { name: 'Add' }));

    expect(calls.find((c) => c.method === 'POST').body).toEqual({ seats: 50 });
  });

  it('deletes after confirmation and shows why when refused', async () => {
    fakeApi({
      ...list,
      'DELETE /api/events/1': {
        status: 409,
        body: { error: 'This event has bookings and cannot be deleted' },
      },
    });
    vi.stubGlobal('confirm', () => true);
    renderApp('/', admin);

    await screen.findByRole('heading', { name: 'Rock Night' });
    await click('Delete');

    expect(await screen.findByRole('alert')).toHaveTextContent('cannot be deleted');
  });
});

describe('booking is not offered to admins', () => {
  it('shows no Book button and no My Bookings link', async () => {
    fakeApi(list);
    renderApp('/', admin);

    await screen.findByRole('heading', { name: 'Rock Night' });
    expect(screen.queryByRole('button', { name: 'Book' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'My Bookings' })).not.toBeInTheDocument();
  });

  it('sends an admin who opens My Bookings back to the events', async () => {
    fakeApi(list);
    renderApp('/bookings', admin);

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });
});

describe('event date', () => {
  it('does not offer past dates in the picker', async () => {
    fakeApi(list);
    renderApp('/', admin);

    await userEvent.click(await screen.findByRole('button', { name: 'Add event' }));

    const min = screen.getByLabelText('Date and time').getAttribute('min');
    expect(Math.abs(new Date(min) - new Date())).toBeLessThan(2 * 60000);
  });
});
