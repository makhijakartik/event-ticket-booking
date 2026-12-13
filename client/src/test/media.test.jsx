import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const user = { id: 8, name: 'Asha', email: 'asha@example.com', role: 'USER' };
const admin = { ...user, id: 1, role: 'ADMIN' };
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
const rich = { ...rock, description: 'Doors open at six.', imageUrl: '/api/events/1/image?v=1' };
const list = (event) => ({ 'GET /api/events': { body: { events: [event] } } });
const photo = () => new File(['fake'], 'poster.png', { type: 'image/png' });
const openDialog = async (button) => {
  await userEvent.click(await screen.findByRole('button', { name: button }));
  return within(screen.getByRole('dialog'));
};

describe('event details for users', () => {
  it('shows the picture and description in a details box', async () => {
    fakeApi(list(rich));
    renderApp('/', user);

    const dialog = await openDialog('View details');

    expect(dialog.getByRole('img', { name: 'Rock Night' })).toHaveAttribute('src', rich.imageUrl);
    expect(dialog.getByText('Doors open at six.')).toBeInTheDocument();
  });
});

describe('admin adds details and a picture', () => {
  it('sends the description, then uploads the image', async () => {
    const calls = fakeApi({
      ...list(rock),
      'POST /api/events': { status: 201, body: { event: { ...rock, id: 7 } } },
      'PUT /api/events/7/image': { body: { event: rock } },
    });
    renderApp('/', admin);
    const dialog = await openDialog('Add event');

    await userEvent.type(dialog.getByLabelText('Event code'), 'x-1');
    await userEvent.type(dialog.getByLabelText('Name'), 'Show');
    await userEvent.type(dialog.getByLabelText('Venue'), 'Hall');
    await userEvent.type(dialog.getByLabelText('Date and time'), '2099-07-01T19:00');
    await userEvent.type(dialog.getByLabelText('Ticket price (₹)'), '10');
    await userEvent.type(dialog.getByLabelText('Seats available'), '5');
    await userEvent.type(dialog.getByLabelText('Description'), 'Bring a friend.');
    await userEvent.upload(dialog.getByLabelText('Event image'), photo());
    await userEvent.click(dialog.getByRole('button', { name: 'Save event' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Event added');
    expect(calls.find((c) => c.method === 'POST').body.description).toBe('Bring a friend.');
    expect(calls.find((c) => c.path === '/api/events/7/image').body.image).toMatch(
      /^data:image\/png;base64,/,
    );
  });

  it('can remove the current image', async () => {
    const calls = fakeApi({
      ...list(rich),
      'PUT /api/events/1': { body: { event: rich } },
      'DELETE /api/events/1/image': { body: { event: rock } },
    });
    renderApp('/', admin);
    const dialog = await openDialog('Edit');

    await userEvent.click(dialog.getByLabelText('Remove current image'));
    await userEvent.click(dialog.getByRole('button', { name: 'Save event' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Event updated');
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/api/events/1/image')).toBe(true);
  });
});
