const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');
const { tiered } = require('./helpers/seatingEvents');

const NOW = new Date('2030-01-01T12:00:00Z');
const MESSAGE = 'Date and time must be in the future';
const app = createApp({ now: () => NOW });
let admin;

beforeEach(async () => {
  await resetDb();
  admin = await createUser('ADMIN');
});
afterAll(() => db.$disconnect());

const call = (method, path, body) =>
  request(app)[method](`/api/events${path}`).set('Authorization', admin.auth).send(body);

describe('event dates', () => {
  it.each([
    ['yesterday', '2029-12-31T12:00:00Z'],
    ['exactly now', '2030-01-01T12:00:00Z'],
  ])('cannot add an event starting %s', async (_label, startsAt) => {
    const response = await call('post', '', tiered({ startsAt }));

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(MESSAGE);
    expect(await db.event.count()).toBe(0);
  });

  it('can add an event starting a minute from now', async () => {
    expect((await call('post', '', tiered({ startsAt: '2030-01-01T12:01:00Z' }))).status).toBe(201);
  });

  it('cannot move an event into the past', async () => {
    const event = await createEvent();

    const response = await call('put', `/${event.id}`, { startsAt: '2029-06-01T10:00:00Z' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(MESSAGE);
    expect((await db.event.findUnique({ where: { id: event.id } })).startsAt).toEqual(event.startsAt);
  });
});
