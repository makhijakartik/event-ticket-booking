const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');

const app = createApp();
const newEvent = {
  code: 'rock-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  startsAt: '2030-06-01T18:00:00+05:30',
  price: 499.5,
  seatsAvailable: 100,
};
let admin;
let user;

beforeEach(async () => {
  await resetDb();
  admin = await createUser('ADMIN');
  user = await createUser('USER');
});
afterAll(() => db.$disconnect());

const add = (body, who = admin) =>
  request(app).post('/api/events').set('Authorization', who.auth).send(body);
const update = (id, body, who = admin) =>
  request(app).put(`/api/events/${id}`).set('Authorization', who.auth).send(body);
const remove = (id, who = admin) =>
  request(app).delete(`/api/events/${id}`).set('Authorization', who.auth);

describe('POST /api/events', () => {
  it('lets an admin add an event', async () => {
    const response = await add(newEvent);

    expect(response.status).toBe(201);
    expect(response.body.event).toEqual({
      id: expect.any(Number),
      code: 'ROCK-01',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      startsAt: '2030-06-01T12:30:00.000Z',
      price: 499.5,
      seatsAvailable: 100,
      seatingType: 'general',
    });
  });

  it('rejects a duplicate event code, ignoring case', async () => {
    await add(newEvent);

    const response = await add({ ...newEvent, code: 'ROCK-01' });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('An event with this code already exists');
  });

  it.each([
    ['a missing name', { name: '' }],
    ['an unknown category', { category: 'circus' }],
    ['a date without a time zone', { startsAt: '2030-06-01T18:00:00' }],
    ['a negative price', { price: -1 }],
    ['a price with three decimals', { price: 1.005 }],
    ['fractional seats', { seatsAvailable: 2.5 }],
    ['seats as text', { seatsAvailable: '10' }],
  ])('rejects %s', async (_label, override) => {
    const response = await add({ ...newEvent, ...override });

    expect(response.status).toBe(400);
    expect(await db.event.count()).toBe(0);
  });

  it('is forbidden to ordinary users and requires login', async () => {
    expect((await add(newEvent, user)).status).toBe(403);
    expect((await request(app).post('/api/events').send(newEvent)).status).toBe(401);
  });
});

describe('PUT /api/events/:id', () => {
  it('updates only the fields that are sent', async () => {
    const event = await createEvent();

    const response = await update(event.id, { name: 'Jazz Night', price: 700 });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ name: 'Jazz Night', price: 700, code: event.code });
  });

  it('rejects a code that another event uses', async () => {
    const first = await createEvent();
    const second = await createEvent();

    expect((await update(second.id, { code: first.code })).status).toBe(409);
  });

  it('does not allow changing seats', async () => {
    const event = await createEvent();

    const response = await update(event.id, { seatsAvailable: 5 });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Use add-seats to change the number of seats');
  });

  it('rejects an empty update', async () => {
    const event = await createEvent();

    expect((await update(event.id, {})).status).toBe(400);
  });

  it.each([999999, 'abc'])('returns 404 for event "%s"', async (id) => {
    expect((await update(id, { name: 'X' })).status).toBe(404);
  });

  it('is forbidden to ordinary users', async () => {
    const event = await createEvent();

    expect((await update(event.id, { name: 'X' }, user)).status).toBe(403);
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes an event without bookings', async () => {
    const event = await createEvent();

    expect((await remove(event.id)).status).toBe(204);
    expect(await db.event.count()).toBe(0);
  });

  it('refuses to delete an event that has bookings', async () => {
    const event = await createEvent();
    await db.booking.create({
      data: { userId: user.user.id, eventId: event.id, tickets: 1, totalPaise: 50000 },
    });

    const response = await remove(event.id);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('This event has bookings and cannot be deleted');
  });

  it('returns 404 for a missing event and 403 for ordinary users', async () => {
    const event = await createEvent();

    expect((await remove(999999)).status).toBe(404);
    expect((await remove(event.id, user)).status).toBe(403);
  });
});
