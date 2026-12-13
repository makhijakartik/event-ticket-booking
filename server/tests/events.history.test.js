const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');

const NOW = new Date('2030-01-01T00:00:00Z');
const app = createApp({ now: () => NOW });
let admin;
let user;

beforeEach(async () => {
  await resetDb();
  admin = await createUser('ADMIN');
  user = await createUser();
});
afterAll(() => db.$disconnect());

const history = (who = admin) =>
  request(app).get('/api/events/history').set('Authorization', who.auth);
const sell = (eventId, tickets, status = 'CONFIRMED') =>
  db.booking.create({
    data: { userId: user.user.id, eventId, tickets, totalPaise: 100, status },
  });

describe('GET /api/events/history', () => {
  it('lists past events, most recent first, without upcoming ones', async () => {
    await createEvent({ name: 'Older', startsAt: new Date('2029-03-01') });
    await createEvent({ name: 'Recent', startsAt: new Date('2029-12-01') });
    await createEvent({ name: 'Upcoming', startsAt: new Date('2030-06-01') });

    const response = await history();

    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.name)).toEqual(['Recent', 'Older']);
  });

  it('counts seats sold from confirmed bookings only', async () => {
    const event = await createEvent({ startsAt: new Date('2029-03-01'), seatsAvailable: 95 });
    await sell(event.id, 3);
    await sell(event.id, 2);
    await sell(event.id, 4, 'CANCELLED');

    const [past] = (await history()).body.events;

    expect(past).toMatchObject({ id: event.id, seatsSold: 5, totalSeats: 100 });
  });

  it('shows zero for an event nobody booked', async () => {
    await createEvent({ startsAt: new Date('2029-03-01') });

    expect((await history()).body.events[0].seatsSold).toBe(0);
  });

  it('is only for admins', async () => {
    expect((await history(user)).status).toBe(403);
    expect((await request(app).get('/api/events/history')).status).toBe(401);
  });
});

describe('revenue in the history', () => {
  const sale = (eventId, totalPaise, status = 'CONFIRMED') =>
    db.booking.create({
      data: { userId: user.user.id, eventId, tickets: 1, totalPaise, status },
    });

  it('adds up what confirmed bookings paid, not the current price', async () => {
    const event = await createEvent({ startsAt: new Date('2029-03-01'), pricePaise: 99900 });
    await sale(event.id, 50000);
    await sale(event.id, 49950);
    await sale(event.id, 70000, 'CANCELLED');

    expect((await history()).body.events[0].revenue).toBe(999.5);
  });

  it('is zero for an event nobody booked', async () => {
    await createEvent({ startsAt: new Date('2029-03-01') });

    expect((await history()).body.events[0].revenue).toBe(0);
  });
});
