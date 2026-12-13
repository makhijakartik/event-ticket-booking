const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser } = require('./helpers/fixtures');
const { seatmap } = require('./helpers/seatingEvents');
const { bookingApi, createUsers, countByStatus, eventRow } = require('./helpers/bookingApi');

jest.setTimeout(60000);

let server;
let api;
let user;
let event;
/** Seat ids by section and label, e.g. seats.Premium.A1 */
let seats;

beforeAll(() => {
  server = createApp().listen(0);
  api = bookingApi(server);
});
beforeEach(async () => {
  await resetDb();
  user = await createUser();
  event = await api.createSeatingEvent(seatmap());
  seats = Object.fromEntries(
    (await layout()).map((tier) => [
      tier.name,
      Object.fromEntries(tier.seats.map((seat) => [seat.label, seat.id])),
    ]),
  );
});
afterAll(async () => {
  server.close();
  await db.$disconnect();
});

async function layout() {
  const response = await request(server)
    .get(`/api/events/${event.id}/seats`)
    .set('Authorization', user.auth);
  return response.body.tiers;
}
const book = (seatIds, who = user, key) => api.book(who, event.id, { seatIds }, key);
const freeSeats = async () => (await eventRow(event.id)).seatsAvailable;
const takenSeats = () => db.seat.count({ where: { bookingId: { not: null } } });

describe('booking exact seats', () => {
  it('books the chosen seats at their section prices', async () => {
    const response = await book([seats.Premium.A1, seats.Standard.A1]);

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      tickets: 2,
      totalPrice: 1100,
      seats: ['Premium A1', 'Standard A1'],
    });
    expect(await freeSeats()).toBe(8);
    const [premium] = await layout();
    expect(premium.seats[0].available).toBe(false);
  });

  it.each([
    ['no seats', () => ({})],
    ['an empty list', () => ({ seatIds: [] })],
    ['the same seat twice', () => ({ seatIds: [seats.Premium.A1, seats.Premium.A1] })],
    ['a seat that does not exist', () => ({ seatIds: [999999] })],
    ['a count that differs from the seats', () => ({ seatIds: [seats.Premium.A1], tickets: 2 })],
  ])('rejects %s', async (_label, body) => {
    const response = await api.book(user, event.id, body());

    expect(response.status).toBe(400);
    expect(await takenSeats()).toBe(0);
  });

  it('books nothing if any chosen seat is taken', async () => {
    await book([seats.Premium.A2]);

    const response = await book([seats.Premium.A1, seats.Premium.A2], await createUser());

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Already booked: Premium A2');
    expect(await takenSeats()).toBe(1);
    expect(await freeSeats()).toBe(9);
  });

  it('frees the seats on cancel but remembers them on the booking', async () => {
    const { booking } = (await book([seats.Premium.A1, seats.Premium.A2])).body;

    const response = await api.cancel(user, booking.id);

    expect(response.body.booking.seats).toEqual(['Premium A1', 'Premium A2']);
    expect(await takenSeats()).toBe(0);
    expect(await freeSeats()).toBe(10);
    expect((await eventRow(event.id)).tiers[0].seatsAvailable).toBe(4);
    expect((await book([seats.Premium.A1])).status).toBe(201);
  });

  it('gives one seat to exactly one of 20 people', async () => {
    const users = await createUsers(20);

    const responses = await Promise.all(users.map((u) => book([seats.Premium.A1], u)));

    expect(countByStatus(responses)).toEqual({ 201: 1, 409: 19 });
    expect(await takenSeats()).toBe(1);
    expect(await freeSeats()).toBe(9);
  });

  it('gives overlapping choices all of their seats or none', async () => {
    const users = await createUsers(20);
    const { A1, A2, B1 } = seats.Premium;
    // Listed in opposite orders, which would deadlock without ordered locking.
    const choices = [[A1, A2], [A2, A1], [A2, B1], [B1, A2]];

    const responses = await Promise.all(users.map((u, i) => book(choices[i % 4], u)));

    expect(countByStatus(responses)).toEqual({ 201: 1, 409: 19 });
    expect(await takenSeats()).toBe(2);
    expect(await freeSeats()).toBe(8);
  });

  it('books once when the same request arrives several times', async () => {
    const copies = Array.from({ length: 5 }, () => book([seats.Premium.A1], user, 'tap'));

    const responses = await Promise.all(copies);

    expect(countByStatus(responses)).toEqual({ 200: 4, 201: 1 });
    expect(await db.booking.count()).toBe(1);
  });
});
