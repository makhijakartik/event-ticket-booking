import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const user = { id: 1, name: 'Asha', email: 'asha@example.com', role: 'USER' };
const event = (overrides) => ({
  id: 1,
  code: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  startsAt: '2099-06-01T12:30:00.000Z',
  price: 500,
  seatsAvailable: 100,
  ...overrides,
});
const list = (...events) => ({ 'GET /api/events': { body: { events } } });
const card = async (name) => (await screen.findByRole('heading', { name })).closest('article');

describe('events page', () => {
  it('shows each event with its price and seats', async () => {
    fakeApi(list(event({ seatsAvailable: 3 })));
    renderApp('/', user);

    const rock = await card('Rock Night');
    expect(rock).toHaveTextContent('City Arena');
    expect(rock).toHaveTextContent('₹500');
    expect(rock).toHaveTextContent('Only 3 seats left');
  });

  it.each([
    ['sold out', { seatsAvailable: 0 }, 'Sold out'],
    ['already started', { startsAt: '2020-01-01T00:00:00.000Z' }, 'Started'],
  ])('disables booking when %s', async (_label, overrides, text) => {
    fakeApi(list(event(overrides)));
    renderApp('/', user);

    const button = within(await card('Rock Night')).getByRole('button', { name: text });
    expect(button).toBeDisabled();
  });

  it('searches with the filled-in filters', async () => {
    const calls = fakeApi({
      ...list(event()),
      'GET /api/events/search?name=cup&category=sports&maxPrice=900': {
        body: { events: [event({ id: 2, name: 'Cup Final' })] },
      },
    });
    renderApp('/', user);
    await card('Rock Night');

    await userEvent.type(screen.getByLabelText('Name'), 'cup');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'sports');
    await userEvent.type(screen.getByLabelText('Max price'), '900');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(await card('Cup Final')).toBeInTheDocument();
    expect(calls.at(-1).path).toContain('/search?');
  });

  it('says when nothing matches', async () => {
    fakeApi(list());
    renderApp('/', user);

    expect(await screen.findByText('No events found.')).toBeInTheDocument();
  });

  it('books the chosen number of tickets and shows the total first', async () => {
    const calls = fakeApi({
      ...list(event()),
      'POST /api/events/1/hold': { status: 201, body: { hold: { id: 9, totalPrice: 1500, secondsLeft: 60 } } },
      'POST /api/bookings/9/pay': { body: { booking: { id: 9, ticketIds: [] } } },
    });
    renderApp('/', user);

    await userEvent.click(within(await card('Rock Night')).getByRole('button', { name: 'Book' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Tickets'));
    await userEvent.type(within(dialog).getByLabelText('Tickets'), '3');
    expect(dialog).toHaveTextContent('₹1,500');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Pay ₹1,500' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Done' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Booked 3 tickets for Rock Night');
    const sent = calls.find((c) => c.method === 'POST');
    expect(sent.body).toEqual({ tickets: 3 });
    expect(sent.headers['Idempotency-Key']).toEqual(expect.any(String));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the box open with the reason when booking fails', async () => {
    fakeApi({
      ...list(event()),
      'POST /api/events/1/hold': { status: 409, body: { error: 'Only 1 seat left' } },
    });
    renderApp('/', user);

    await userEvent.click(within(await card('Rock Night')).getByRole('button', { name: 'Book' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      'Only 1 seat left',
    );
  });
});
