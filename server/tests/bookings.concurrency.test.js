const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');

jest.setTimeout(60000);

let server;
let users;

beforeAll(() => {
  server = createApp().listen(0);
});
beforeEach(async () => {
  await resetDb();
  users = await Promise.all(Array.from({ length: 50 }, () => createUser()));
});
afterAll(async () => {
  server.close();
  await db.$disconnect();
});

const book = (user, event, tickets = 1) =>
  request(server)
    .post(`/api/events/${event.id}/book`)
    .set('Authorization', user.auth)
    .send({ tickets });
const countByStatus = (responses) =>
  responses.reduce((counts, { status }) => ({ ...counts, [status]: (counts[status] ?? 0) + 1 }), {});

async function expectSoldExactly(event, seats) {
  const stored = await db.event.findUnique({ where: { id: event.id } });
  const sold = await db.booking.aggregate({ _sum: { tickets: true } });
  expect(stored.seatsAvailable).toBe(0);
  expect(sold._sum.tickets).toBe(seats);
}

describe('booking under concurrency', () => {
  it('sells exactly 10 seats when 50 people ask at once', async () => {
    const event = await createEvent({ seatsAvailable: 10 });

    const responses = await Promise.all(users.map((user) => book(user, event)));

    expect(countByStatus(responses)).toEqual({ 201: 10, 409: 40 });
    await expectSoldExactly(event, 10);
  });

  it('never oversells when people ask for several tickets', async () => {
    const event = await createEvent({ seatsAvailable: 20 });

    const responses = await Promise.all(users.map((user) => book(user, event, 4)));

    expect(countByStatus(responses)).toEqual({ 201: 5, 409: 45 });
    await expectSoldExactly(event, 20);
  });
});
