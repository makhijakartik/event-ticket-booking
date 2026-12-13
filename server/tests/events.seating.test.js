const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser } = require('./helpers/fixtures');
const { tiered, seatmap } = require('./helpers/seatingEvents');

const app = createApp();
let admin;

beforeEach(async () => {
  await resetDb();
  admin = await createUser('ADMIN');
});
afterAll(() => db.$disconnect());

const call = (method, path, body) =>
  request(app)[method](`/api/events${path}`).set('Authorization', admin.auth).send(body);
const add = (body) => call('post', '', body);

describe('creating events with a seating type', () => {
  it('derives the total seats and starting price of a tiered event', async () => {
    const response = await add(tiered());

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({ seatingType: 'tiered', price: 500, seatsAvailable: 30 });
    expect(response.body.event.tiers).toEqual([
      { id: expect.any(Number), name: 'VIP', price: 2000, seatsAvailable: 10 },
      { id: expect.any(Number), name: 'Regular', price: 500, seatsAvailable: 20 },
    ]);
  });

  it('creates every seat of a seat map', async () => {
    const response = await add(seatmap());

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({ seatingType: 'seatmap', price: 300, seatsAvailable: 10 });
    expect(await db.seat.count()).toBe(10);
  });

  it('defaults to general admission', async () => {
    const { tiers, seatingType, ...body } = tiered();

    const response = await add({ ...body, price: 100, seatsAvailable: 5 });

    expect(response.body.event).toMatchObject({ seatingType: 'general', seatsAvailable: 5 });
    expect(response.body.event).not.toHaveProperty('tiers');
  });

  it.each([
    ['tiers missing', tiered({ tiers: [] })],
    ['two tiers with one name', tiered({ tiers: [{ name: 'A', price: 1, seats: 1 }, { name: 'a', price: 2, seats: 1 }] })],
    ['a tier without seats', tiered({ tiers: [{ name: 'A', price: 1, seats: 0 }] })],
    ['more than 26 rows', seatmap({ tiers: [{ name: 'A', price: 1, rows: 27, seatsPerRow: 5 }] })],
    ['more than 40 seats per row', seatmap({ tiers: [{ name: 'A', price: 1, rows: 1, seatsPerRow: 41 }] })],
    ['an unknown seating type', tiered({ seatingType: 'standing' })],
  ])('rejects %s', async (_label, body) => {
    expect((await add(body)).status).toBe(400);
    expect(await db.event.count()).toBe(0);
  });
});

describe('GET /api/events/:id/seats', () => {
  it('returns the layout with labels and availability', async () => {
    const { event } = (await add(seatmap())).body;

    const response = await call('get', `/${event.id}/seats`);

    expect(response.status).toBe(200);
    const [premium] = response.body.tiers;
    expect(premium).toMatchObject({ name: 'Premium', price: 800 });
    expect(premium.seats[0]).toEqual({ id: expect.any(Number), row: 1, number: 1, label: 'A1', available: true });
    expect(premium.seats).toHaveLength(4);
  });

  it('is only for seat map events', async () => {
    const { event } = (await add(tiered())).body;

    expect((await call('get', `/${event.id}/seats`)).status).toBe(400);
    expect((await call('get', '/999999/seats')).status).toBe(404);
  });
});

describe('managing tiered and seat map events', () => {
  it('changes tier prices and the starting price with them', async () => {
    const { event } = (await add(tiered())).body;

    const response = await call('put', `/${event.id}`, { tiers: [{ id: event.tiers[1].id, price: 2500 }] });

    expect(response.status).toBe(200);
    expect(response.body.event.price).toBe(2000);
  });

  it.each([
    ['the seating type', { seatingType: 'general' }],
    ['a single price', { price: 5 }],
    ['a tier of another event', { tiers: [{ id: 999999, price: 5 }] }],
  ])('does not allow changing %s', async (_label, change) => {
    const { event } = (await add(tiered())).body;

    expect((await call('put', `/${event.id}`, change)).status).toBe(400);
  });

  it('adds seats to one tier', async () => {
    const { event } = (await add(tiered())).body;

    const response = await call('post', `/${event.id}/add-seats`, { tierId: event.tiers[0].id, seats: 5 });

    expect(response.body.event.seatsAvailable).toBe(35);
    expect(response.body.event.tiers[0].seatsAvailable).toBe(15);
  });

  it('adds rows to a seat map section', async () => {
    const { event } = (await add(seatmap())).body;

    const response = await call('post', `/${event.id}/add-seats`, { tierId: event.tiers[0].id, rows: 1 });

    expect(response.body.event.seatsAvailable).toBe(12);
    const layout = (await call('get', `/${event.id}/seats`)).body;
    expect(layout.tiers[0].seats.map((s) => s.label)).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
  });

  it('needs a tier to add seats to, and no more than 26 rows', async () => {
    const { event } = (await add(seatmap())).body;
    const add_ = (body) => call('post', `/${event.id}/add-seats`, body);

    expect((await add_({ seats: 5 })).status).toBe(400);
    expect((await add_({ tierId: 999999, rows: 1 })).status).toBe(400);
    expect((await add_({ tierId: event.tiers[0].id, rows: 25 })).status).toBe(400);
  });

  it('deletes an event without bookings, including its seats', async () => {
    const { event } = (await add(seatmap())).body;

    expect((await call('delete', `/${event.id}`)).status).toBe(204);
    expect(await db.seat.count()).toBe(0);
  });
});
