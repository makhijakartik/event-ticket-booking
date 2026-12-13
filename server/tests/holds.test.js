const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createUsers, createEvent } = require('./helpers/fixtures');
const { seatmap, tiered } = require('./helpers/seatingEvents');
const { countByStatus } = require('./helpers/bookingApi');

jest.setTimeout(60000);

const START = new Date('2030-01-01T00:00:00Z');
let clock;
let server;
let u1;
let u2;
let admin;

beforeAll(() => {
  server = createApp({ now: () => clock }).listen(0);
});
beforeEach(async () => {
  clock = START;
  await resetDb();
  u1 = await createUser();
  u2 = await createUser();
  admin = await createUser('ADMIN');
});
afterAll(async () => {
  server.close();
  await db.$disconnect();
});

const call = (method, path, who, body, headers = {}) =>
  request(server)[method](`/api${path}`).set('Authorization', who.auth).set(headers).send(body);
const hold = (who, eventId, body, headers) =>
  call('post', `/events/${eventId}/hold`, who, body, headers);
const pay = (who, id) => call('post', `/bookings/${id}/pay`, who);
const release = (who, id) => call('post', `/bookings/${id}/release`, who);
const wait = (seconds) => {
  clock = new Date(clock.getTime() + seconds * 1000);
};
const seatsOf = async (id) => (await db.event.findUnique({ where: { id } })).seatsAvailable;

async function seatEvent() {
  const event = (await call('post', '/events', admin, seatmap())).body.event;
  const layout = async () => (await call('get', `/events/${event.id}/seats`, u2)).body.tiers[0].seats;
  const [a1, a2] = (await layout()).map((seat) => seat.id);
  return { event, layout, a1, a2 };
}

describe('holding seats while paying', () => {
  it('reserves without confirming, and gives 60 seconds', async () => {
    const event = await createEvent({ seatsAvailable: 10 });

    const response = await hold(u1, event.id, { tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.hold).toMatchObject({ status: 'pending', secondsLeft: 60, totalPrice: 1000 });
    expect(response.body.hold.ticketIds).toEqual([]);
    expect(await seatsOf(event.id)).toBe(8);
    expect((await call('get', '/bookings/me', u1)).body.bookings).toEqual([]);
  });

  it('stops a second user from taking a held seat', async () => {
    const { event, layout, a1 } = await seatEvent();
    await hold(u1, event.id, { seatIds: [a1] });

    const response = await hold(u2, event.id, { seatIds: [a1] });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Being paid for by someone else: Premium A1');
    expect((await layout())[0]).toMatchObject({ available: false, held: true });
  });

  it('confirms on payment and issues the ticket IDs', async () => {
    const { event, layout, a1 } = await seatEvent();
    const { id } = (await hold(u1, event.id, { seatIds: [a1] })).body.hold;

    const response = await pay(u1, id);

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe('confirmed');
    expect(response.body.booking.ticketIds).toHaveLength(1);
    expect((await layout())[0]).not.toHaveProperty('held');
    expect((await hold(u2, event.id, { seatIds: [a1] })).body.error).toBe('Already booked: Premium A1');
  });

  it('frees the seats when the user cancels the payment', async () => {
    const { event, a1 } = await seatEvent();
    const { id } = (await hold(u1, event.id, { seatIds: [a1] })).body.hold;

    expect((await release(u1, id)).status).toBe(204);

    expect((await hold(u2, event.id, { seatIds: [a1] })).status).toBe(201);
    expect(await db.booking.count()).toBe(1);
  });

  it('frees the seats after 60 seconds and then refuses payment', async () => {
    const { event, a1 } = await seatEvent();
    const { id } = (await hold(u1, event.id, { seatIds: [a1] })).body.hold;

    wait(59);
    expect((await hold(u2, event.id, { seatIds: [a1] })).status).toBe(409);
    wait(2);
    expect((await hold(u2, event.id, { seatIds: [a1] })).status).toBe(201);
    const late = await pay(u1, id);

    expect(late.status).toBe(409);
    expect(late.body.error).toBe('Your time ran out and the seats were released');
  });

  it('holds general and tier places the same way', async () => {
    const general = await createEvent({ seatsAvailable: 1 });
    const event = (await call('post', '/events', admin, tiered())).body.event;
    const vip = event.tiers[0].id;

    await hold(u1, general.id, { tickets: 1 });
    await hold(u1, event.id, { tickets: 10, tierId: vip });

    expect((await hold(u2, general.id, { tickets: 1 })).body.error).toMatch(/held for payment/);
    expect((await hold(u2, event.id, { tickets: 1, tierId: vip })).status).toBe(409);
    wait(61);
    expect((await hold(u2, general.id, { tickets: 1 })).status).toBe(201);
    expect((await hold(u2, event.id, { tickets: 1, tierId: vip })).status).toBe(201);
  });

  it('keeps only the latest hold of a user for an event', async () => {
    const { event, a1, a2 } = await seatEvent();
    await hold(u1, event.id, { seatIds: [a1] });

    await hold(u1, event.id, { seatIds: [a2] });

    expect((await hold(u2, event.id, { seatIds: [a1] })).status).toBe(201);
  });

  it('pays once even when the button is pressed twice', async () => {
    const event = await createEvent();
    const { id } = (await hold(u1, event.id, { tickets: 2 })).body.hold;

    const responses = await Promise.all([pay(u1, id), pay(u1, id)]);

    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(await db.ticket.count()).toBe(2);
  });

  it("does not let another user pay, release or cancel someone's hold", async () => {
    const event = await createEvent();
    const { id } = (await hold(u1, event.id, { tickets: 1 })).body.hold;

    expect((await pay(u2, id)).status).toBe(403);
    expect((await release(u2, id)).status).toBe(403);
    expect((await call('post', `/bookings/${id}/cancel`, u1)).status).toBe(409);
    expect((await hold(admin, event.id, { tickets: 1 })).status).toBe(403);
  });

  it('gives one seat to exactly one of 20 people pressing Confirm together', async () => {
    const { event, a1 } = await seatEvent();
    const users = await createUsers(20);

    const responses = await Promise.all(users.map((user) => hold(user, event.id, { seatIds: [a1] })));

    expect(countByStatus(responses)).toEqual({ 201: 1, 409: 19 });
  });
});
