const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');

const app = createApp();
let user;
let event;

beforeEach(async () => {
  await resetDb();
  user = await createUser();
  event = await createEvent({ seatsAvailable: 10 });
});
afterAll(() => db.$disconnect());

const book = async (tickets = 2, who = user) =>
  (
    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', who.auth)
      .send({ tickets })
  ).body.booking;
const cancel = (id, who = user) =>
  request(app).post(`/api/bookings/${id}/cancel`).set('Authorization', who.auth);
const mine = (who = user) => request(app).get('/api/bookings/me').set('Authorization', who.auth);
const seatsNow = async () =>
  (await db.event.findUnique({ where: { id: event.id } })).seatsAvailable;
const startEvent = () =>
  db.event.update({ where: { id: event.id }, data: { startsAt: new Date('2020-01-01') } });

describe('GET /api/bookings/me', () => {
  it("lists only the user's bookings, newest first, with event details", async () => {
    const older = await book(1);
    const newer = await book(2);
    await book(1, await createUser());

    const response = await mine();

    expect(response.status).toBe(200);
    expect(response.body.bookings.map((b) => b.id)).toEqual([newer.id, older.id]);
    expect(response.body.bookings[0]).toMatchObject({
      tickets: 2,
      totalPrice: 1000,
      status: 'confirmed',
      cancellable: true,
      event: { id: event.id, name: event.name, venue: event.venue, code: event.code },
    });
  });

  it('marks cancelled and started bookings as not cancellable', async () => {
    await cancel((await book()).id);
    await book();
    await startEvent();

    const { bookings } = (await mine()).body;

    expect(bookings.map((b) => b.cancellable)).toEqual([false, false]);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels the booking and returns the seats', async () => {
    const booking = await book(3);

    const response = await cancel(booking.id);

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe('cancelled');
    expect(await seatsNow()).toBe(10);
  });

  it('cannot be done twice', async () => {
    const booking = await book(3);
    await cancel(booking.id);

    const response = await cancel(booking.id);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('This booking is already cancelled');
    expect(await seatsNow()).toBe(10);
  });

  it('returns the seats once when clicked many times at once', async () => {
    const booking = await book(3);

    const responses = await Promise.all(Array.from({ length: 8 }, () => cancel(booking.id)));

    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(responses.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await seatsNow()).toBe(10);
  });

  it.each(['USER', 'ADMIN'])('is refused to another %s', async (role) => {
    const booking = await book();

    const response = await cancel(booking.id, await createUser(role));

    expect(response.status).toBe(403);
    expect(await seatsNow()).toBe(8);
  });

  it('is refused once the event has started', async () => {
    const booking = await book();
    await startEvent();

    const response = await cancel(booking.id);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('This event has already started');
    expect(await seatsNow()).toBe(8);
  });

  it('returns 404 for a missing booking', async () => {
    expect((await cancel(999999)).status).toBe(404);
  });
});
