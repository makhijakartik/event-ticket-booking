const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');

const app = createApp();
let admin;
let event;

beforeEach(async () => {
  await resetDb();
  admin = await createUser('ADMIN');
  event = await createEvent({ seatsAvailable: 10 });
});
afterAll(() => db.$disconnect());

const addSeats = (body, who = admin, id = event.id) =>
  request(app).post(`/api/events/${id}/add-seats`).set('Authorization', who.auth).send(body);
const seatsNow = async () =>
  (await db.event.findUnique({ where: { id: event.id } })).seatsAvailable;

describe('POST /api/events/:id/add-seats', () => {
  it('adds to the seats available', async () => {
    const response = await addSeats({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event.seatsAvailable).toBe(60);
  });

  it('keeps every addition when several arrive at once', async () => {
    await Promise.all(Array.from({ length: 10 }, () => addSeats({ seats: 5 })));

    expect(await seatsNow()).toBe(60);
  });

  it.each([0, -5, 2.5, '50', undefined])('rejects seats = %p', async (seats) => {
    const response = await addSeats({ seats });

    expect(response.status).toBe(400);
    expect(await seatsNow()).toBe(10);
  });

  it('returns 404 for a missing event', async () => {
    expect((await addSeats({ seats: 1 }, admin, 999999)).status).toBe(404);
  });

  it('is forbidden to ordinary users', async () => {
    expect((await addSeats({ seats: 1 }, await createUser())).status).toBe(403);
  });
});
