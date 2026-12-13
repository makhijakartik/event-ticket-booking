const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser } = require('./helpers/fixtures');
const { tiered } = require('./helpers/seatingEvents');
const { bookingApi, createUsers, countByStatus, eventRow } = require('./helpers/bookingApi');

jest.setTimeout(60000);

let server;
let api;
let user;
let event;
let vip;
let regular;

beforeAll(() => {
  server = createApp().listen(0);
  api = bookingApi(server);
});
beforeEach(async () => {
  await resetDb();
  user = await createUser();
  event = await api.createSeatingEvent(tiered());
  [vip, regular] = event.tiers;
});
afterAll(async () => {
  server.close();
  await db.$disconnect();
});

const seatsLeft = async () => {
  const row = await eventRow(event.id);
  return { total: row.seatsAvailable, tiers: row.tiers.map((tier) => tier.seatsAvailable) };
};

describe('booking a tier', () => {
  it('charges the tier price and reduces only that tier', async () => {
    const response = await api.book(user, event.id, { tickets: 2, tierId: vip.id });

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({ tickets: 2, totalPrice: 4000, tierName: 'VIP' });
    expect(await seatsLeft()).toEqual({ total: 28, tiers: [8, 20] });
  });

  it.each([
    ['no tier', { tickets: 1 }, 400, 'Choose a tier of this event'],
    ['an unknown tier', { tickets: 1, tierId: 999999 }, 400, 'Choose a tier of this event'],
    ['no ticket count', {}, 400, 'Tickets must be a whole number of at least 1'],
  ])('rejects %s', async (_label, body, status, error) => {
    const response = await api.book(user, event.id, body);

    expect(response.status).toBe(status);
    expect(response.body.error).toBe(error);
  });

  it('rejects more than the tier has, even if the event has more', async () => {
    const response = await api.book(user, event.id, { tickets: 11, tierId: vip.id });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Only 10 VIP seats left');
    expect(await seatsLeft()).toEqual({ total: 30, tiers: [10, 20] });
  });

  it('returns the seats to the same tier on cancel', async () => {
    const { booking } = (await api.book(user, event.id, { tickets: 3, tierId: regular.id })).body;

    expect((await api.cancel(user, booking.id)).status).toBe(200);
    expect(await seatsLeft()).toEqual({ total: 30, tiers: [10, 20] });
  });

  it('lists the tier in my bookings', async () => {
    await api.book(user, event.id, { tickets: 1, tierId: vip.id });

    const response = await request(server).get('/api/bookings/me').set('Authorization', user.auth);

    expect(response.body.bookings[0].tierName).toBe('VIP');
  });

  it('treats the same key with another tier as a different request', async () => {
    await api.book(user, event.id, { tickets: 1, tierId: vip.id }, 'k1');

    expect((await api.book(user, event.id, { tickets: 1, tierId: vip.id }, 'k1')).status).toBe(200);
    expect((await api.book(user, event.id, { tickets: 1, tierId: regular.id }, 'k1')).status).toBe(409);
  });

  it('never oversells a tier, and other tiers are unaffected', async () => {
    const users = await createUsers(50);

    const responses = await Promise.all([
      ...users.slice(0, 40).map((u) => api.book(u, event.id, { tickets: 1, tierId: vip.id })),
      ...users.slice(40).map((u) => api.book(u, event.id, { tickets: 1, tierId: regular.id })),
    ]);

    expect(countByStatus(responses.slice(0, 40))).toEqual({ 201: 10, 409: 30 });
    expect(countByStatus(responses.slice(40))).toEqual({ 201: 10 });
    expect(await seatsLeft()).toEqual({ total: 10, tiers: [0, 10] });
  });
});
