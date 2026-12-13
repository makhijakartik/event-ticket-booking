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

const book = ({ key, tickets = 2, who = user, target = event }) =>
  request(app)
    .post(`/api/events/${target.id}/book`)
    .set('Authorization', who.auth)
    .set(key ? { 'Idempotency-Key': key } : {})
    .send({ tickets });
const seatsNow = async () =>
  (await db.event.findUnique({ where: { id: event.id } })).seatsAvailable;

describe('Idempotency-Key on booking', () => {
  it('returns the first booking when a request is repeated', async () => {
    const first = await book({ key: 'click-1' });

    const second = await book({ key: 'click-1' });

    expect(second.status).toBe(200);
    expect(second.body.booking.id).toBe(first.body.booking.id);
    expect(await seatsNow()).toBe(8);
  });

  it('books once when the copies arrive together', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => book({ key: 'click-2' })));

    expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(await db.booking.count()).toBe(1);
    expect(await seatsNow()).toBe(8);
  });

  it('replays even after the booking used the last seats', async () => {
    await book({ key: 'click-3', tickets: 10 });

    expect((await book({ key: 'click-3', tickets: 10 })).status).toBe(200);
  });

  it('books again with a new key or no key', async () => {
    await book({ key: 'a' });
    await book({ key: 'b' });
    await book({});
    await book({});

    expect(await db.booking.count()).toBe(4);
  });

  it('keeps the keys of different users apart', async () => {
    await book({ key: 'same' });

    const response = await book({ key: 'same', who: await createUser() });

    expect(response.status).toBe(201);
  });

  it('rejects a key reused for a different request', async () => {
    await book({ key: 'reused' });

    const otherCount = await book({ key: 'reused', tickets: 3 });
    const otherEvent = await book({ key: 'reused', target: await createEvent() });

    expect(otherCount.status).toBe(409);
    expect(otherEvent.status).toBe(409);
    expect(await seatsNow()).toBe(8);
  });

  it('rejects a key that is too long', async () => {
    expect((await book({ key: 'x'.repeat(65) })).status).toBe(400);
  });
});
