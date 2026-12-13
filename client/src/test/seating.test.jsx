import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi } from './fakeApi';
import { renderApp } from './renderApp';

const user = { id: 1, name: 'Asha', email: 'asha@example.com', role: 'USER' };
const admin = { ...user, role: 'ADMIN' };
const base = {
  id: 1,
  code: 'BIG-1',
  name: 'Big Night',
  venue: 'City Arena',
  category: 'sports',
  startsAt: '2099-06-01T12:30:00.000Z',
  price: 500,
  seatsAvailable: 30,
};
const tiers = [
  { id: 11, name: 'VIP', price: 2000, seatsAvailable: 10 },
  { id: 12, name: 'Regular', price: 500, seatsAvailable: 20 },
];
const tiered = { ...base, seatingType: 'tiered', tiers };
const seatmap = { ...base, seatingType: 'seatmap', tiers };
const seat = (id, row, number, available = true) => ({
  id,
  row,
  number,
  label: `${'ABC'[row - 1]}${number}`,
  available,
});
const layout = {
  tiers: [
    { id: 11, name: 'VIP', price: 2000, seats: [seat(1, 1, 1), seat(2, 1, 2, false)] },
    { id: 12, name: 'Regular', price: 500, seats: [seat(3, 1, 1)] },
  ],
};
const list = (event) => ({ 'GET /api/events': { body: { events: [event] } } });
const openCard = async (button) => {
  const card = (await screen.findByRole('heading', { name: 'Big Night' })).closest('article');
  await userEvent.click(within(card).getByRole('button', { name: button }));
  return within(screen.getByRole('dialog'));
};
const booked = { status: 201, body: { hold: { id: 1, totalPrice: 1, secondsLeft: 60 } } };

describe('tiered events', () => {
  it('shows the starting price', async () => {
    fakeApi(list(tiered));
    renderApp('/', user);

    expect(await screen.findByText('from ₹500')).toBeInTheDocument();
  });

  it('books the chosen tier at its price', async () => {
    const calls = fakeApi({ ...list(tiered), 'POST /api/events/1/hold': booked });
    renderApp('/', user);

    const dialog = await openCard('Book');
    await userEvent.selectOptions(dialog.getByLabelText('Tier'), '11');
    await userEvent.clear(dialog.getByLabelText('Tickets'));
    await userEvent.type(dialog.getByLabelText('Tickets'), '2');
    expect(screen.getByRole('dialog')).toHaveTextContent('₹4,000');
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }));

    expect(calls.find((c) => c.method === 'POST').body).toEqual({ tickets: 2, tierId: 11 });
  });
});

describe('seat map events', () => {
  const routes = { ...list(seatmap), 'GET /api/events/1/seats': { body: layout } };

  it('lets the user pick free seats and totals them', async () => {
    const calls = fakeApi({ ...routes, 'POST /api/events/1/hold': booked });
    renderApp('/', user);

    const dialog = await openCard('Choose seats');
    expect(await dialog.findByRole('button', { name: 'VIP A2, booked' })).toBeDisabled();
    await userEvent.click(dialog.getByRole('button', { name: 'VIP A1' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Regular A1' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('₹2,500');
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }));

    expect(calls.find((c) => c.method === 'POST').body).toEqual({ seatIds: [1, 3] });
  });

  it('reloads the map and clears the choice when a seat was just taken', async () => {
    const calls = fakeApi({
      ...routes,
      'POST /api/events/1/hold': { status: 409, body: { error: 'Already booked: VIP A1' } },
    });
    renderApp('/', user);

    const dialog = await openCard('Choose seats');
    await userEvent.click(await dialog.findByRole('button', { name: 'VIP A1' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('Already booked: VIP A1');
    expect(calls.filter((c) => c.path === '/api/events/1/seats')).toHaveLength(2);
    expect(dialog.getByRole('button', { name: 'Confirm booking' })).toBeDisabled();
  });
});

describe('admin seating options', () => {
  const create = { 'POST /api/events': { status: 201, body: { event: tiered } } };

  async function fillDetails() {
    await userEvent.click(await screen.findByRole('button', { name: 'Add event' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Event code'), 'x-1');
    await userEvent.type(dialog.getByLabelText('Name'), 'Show');
    await userEvent.type(dialog.getByLabelText('Venue'), 'Hall');
    await userEvent.type(dialog.getByLabelText('Date and time'), '2099-07-01T19:00');
    return dialog;
  }

  it('creates a tiered event', async () => {
    const calls = fakeApi({ ...list(tiered), ...create });
    renderApp('/', admin);
    const dialog = await fillDetails();

    await userEvent.selectOptions(dialog.getByLabelText('Seating type'), 'tiered');
    await userEvent.type(dialog.getByLabelText('Tier 1 name'), 'Gold');
    await userEvent.type(dialog.getByLabelText('Tier 1 price (₹)'), '900');
    await userEvent.type(dialog.getByLabelText('Tier 1 seats'), '40');
    await userEvent.click(dialog.getByRole('button', { name: 'Save event' }));

    const sent = calls.find((c) => c.method === 'POST').body;
    expect(sent).toMatchObject({ seatingType: 'tiered', tiers: [{ name: 'Gold', price: 900, seats: 40 }] });
    expect(sent).not.toHaveProperty('price');
    expect(sent).not.toHaveProperty('seatsAvailable');
  });

  it('suggests a seat map for theatre and sends rows and seats per row', async () => {
    const calls = fakeApi({ ...list(tiered), ...create });
    renderApp('/', admin);
    const dialog = await fillDetails();

    await userEvent.selectOptions(dialog.getByLabelText('Category'), 'theatre');
    expect(dialog.getByLabelText('Seating type')).toHaveValue('seatmap');
    await userEvent.type(dialog.getByLabelText('Section 1 name'), 'Stalls');
    await userEvent.type(dialog.getByLabelText('Section 1 price (₹)'), '400');
    await userEvent.type(dialog.getByLabelText('Section 1 rows'), '3');
    await userEvent.type(dialog.getByLabelText('Section 1 seats per row'), '8');
    await userEvent.click(dialog.getByRole('button', { name: 'Save event' }));

    expect(calls.find((c) => c.method === 'POST').body.tiers).toEqual([
      { name: 'Stalls', price: 400, rows: 3, seatsPerRow: 8 },
    ]);
  });

  it('adds rows to a seat map section', async () => {
    const calls = fakeApi({
      ...list(seatmap),
      'POST /api/events/1/add-seats': { body: { event: seatmap } },
    });
    renderApp('/', admin);

    const dialog = await openCard('Add seats');
    await userEvent.selectOptions(dialog.getByLabelText('Section'), '12');
    await userEvent.type(dialog.getByLabelText('Rows to add'), '2');
    await userEvent.click(dialog.getByRole('button', { name: 'Add' }));

    expect(calls.find((c) => c.method === 'POST').body).toEqual({ tierId: 12, rows: 2 });
  });
});
