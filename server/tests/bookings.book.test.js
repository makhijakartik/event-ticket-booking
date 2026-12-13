const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');

const NOW = new Date('2030-01-01T00:00:00Z');
const app = createApp({ now: () => NOW });
let user;
let event;

beforeEach(async () => {
  await resetDb();
  user = await createUser();
  event = await createEvent({ seatsAvailable: 10, pricePaise: 49950 });
});
afterAll(() => db.$disconnect());

const book = (body, id = event.id) =>
  request(app).post(`/api/events/${id}/book`).set('Authorization', user.auth).send(body);
const seatsNow = async (id = event.id) =>
  (await db.event.findUnique({ where: { id } })).seatsAvailable;

describe('POST /api/events/:id/book', () => {
  it('books tickets and reduces the seats available', async () => {
    const response = await book({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toEqual({
      id: expect.any(Number),
      eventId: event.id,
      tickets: 2,
      totalPrice: 999,
      status: 'confirmed',
      bookedAt: NOW.toISOString(),
      ticketIds: [expect.any(String), expect.any(String)],
    });
    expect(await seatsNow()).toBe(8);
  });

  it('stores the booking against the user', async () => {
    await book({ tickets: 1 });

    const stored = await db.booking.findFirst();
    expect(stored).toMatchObject({ userId: user.user.id, eventId: event.id, tickets: 1 });
  });

  it('keeps the price paid when the event price changes later', async () => {
    await book({ tickets: 2 });
    await db.event.update({ where: { id: event.id }, data: { pricePaise: 99900 } });

    expect(Number((await db.booking.findFirst()).totalPaise)).toBe(99900);
  });

  it('allows booking every remaining seat', async () => {
    expect((await book({ tickets: 10 })).status).toBe(201);
    expect(await seatsNow()).toBe(0);
  });

  it.each([0, -1, 1.5, '2', null, undefined])('rejects tickets = %p', async (tickets) => {
    const response = await book({ tickets });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Tickets must be a whole number of at least 1');
    expect(await seatsNow()).toBe(10);
  });

  it('rejects more tickets than are left and changes nothing', async () => {
    const response = await book({ tickets: 11 });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Only 10 seats left');
    expect(await seatsNow()).toBe(10);
    expect(await db.booking.count()).toBe(0);
  });

  it('says when an event is sold out', async () => {
    const full = await createEvent({ seatsAvailable: 0 });

    expect((await book({ tickets: 1 }, full.id)).body.error).toBe('This event is sold out');
  });

  it.each([
    ['has passed', '2029-12-31T23:59:59Z'],
    ['starts exactly now', '2030-01-01T00:00:00Z'],
  ])('rejects an event that %s', async (_label, startsAt) => {
    const past = await createEvent({ startsAt: new Date(startsAt) });

    const response = await book({ tickets: 1 }, past.id);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('This event has already started');
    expect(await seatsNow(past.id)).toBe(100);
  });

  it('returns 404 for a missing event and requires login', async () => {
    expect((await book({ tickets: 1 }, 999999)).status).toBe(404);
    expect((await request(app).post(`/api/events/${event.id}/book`)).status).toBe(401);
  });
});

describe('admins and booking', () => {
  it('does not let an admin book, and changes nothing', async () => {
    const admin = await createUser('ADMIN');

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', admin.auth)
      .send({ tickets: 1 });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Admins manage events and cannot book tickets');
    expect(await seatsNow()).toBe(10);
    expect(await db.booking.count()).toBe(0);
  });
});
