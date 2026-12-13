const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');
const { seatmap } = require('./helpers/seatingEvents');

const app = createApp();
let user;
let admin;
let event;

beforeEach(async () => {
  await resetDb();
  user = await createUser();
  admin = await createUser('ADMIN');
  event = await createEvent({ seatsAvailable: 10 });
});
afterAll(() => db.$disconnect());

const call = (method, path, who, body, headers = {}) =>
  request(app)[method](`/api${path}`).set('Authorization', who.auth).set(headers).send(body);
const book = (body, headers) => call('post', `/events/${event.id}/book`, user, body, headers);
const ticketsFor = (eventId, who = admin) => call('get', `/events/${eventId}/tickets`, who);
const ID = /^TKT-[0-9A-F]{16}$/;

describe('ticket IDs', () => {
  it('issues one unique ID for every ticket booked', async () => {
    const { booking } = (await book({ tickets: 3 })).body;

    expect(booking.ticketIds).toHaveLength(3);
    expect(new Set(booking.ticketIds).size).toBe(3);
    booking.ticketIds.forEach((id) => expect(id).toMatch(ID));
  });

  it('issues none when a booking is rejected', async () => {
    await book({ tickets: 11 });

    expect((await ticketsFor(event.id)).body.tickets).toEqual([]);
  });

  it('does not issue more when a request is repeated', async () => {
    const headers = { 'Idempotency-Key': 'again' };
    const first = (await book({ tickets: 2 }, headers)).body.booking;
    const second = (await book({ tickets: 2 }, headers)).body.booking;

    expect(second.ticketIds).toEqual(first.ticketIds);
    expect((await ticketsFor(event.id)).body.tickets).toHaveLength(2);
  });

  it('shows the user their IDs in my bookings', async () => {
    const { booking } = (await book({ tickets: 2 })).body;

    const response = await call('get', '/bookings/me', user);

    expect(response.body.bookings[0].ticketIds).toEqual(booking.ticketIds);
  });

  it('gives each seat of a seat map its own ID', async () => {
    const created = (await call('post', '/events', admin, seatmap())).body.event;
    const layout = (await call('get', `/events/${created.id}/seats`, user)).body.tiers;
    const seatIds = layout[0].seats.slice(0, 2).map((seat) => seat.id);
    await call('post', `/events/${created.id}/book`, user, { seatIds });

    const { tickets } = (await ticketsFor(created.id)).body;

    expect(tickets.map((ticket) => ticket.seat)).toEqual(['Premium A1', 'Premium A2']);
  });
});

describe('GET /api/events/:id/tickets', () => {
  it('shows the admin each ticket ID with the user who booked it', async () => {
    const { booking } = (await book({ tickets: 2 })).body;

    const response = await ticketsFor(event.id);

    expect(response.status).toBe(200);
    expect(response.body.tickets).toHaveLength(2);
    expect(response.body.tickets[0]).toEqual({
      ticketId: booking.ticketIds[0],
      userId: user.user.id,
      userName: user.user.name,
      userEmail: user.user.email,
      bookingId: booking.id,
      tierName: null,
      seat: null,
      status: 'confirmed',
      bookedAt: booking.bookedAt,
    });
  });

  it('marks tickets of a cancelled booking', async () => {
    const { booking } = (await book({ tickets: 1 })).body;
    await call('post', `/bookings/${booking.id}/cancel`, user);

    expect((await ticketsFor(event.id)).body.tickets[0].status).toBe('cancelled');
  });

  it('is only for admins and existing events', async () => {
    expect((await ticketsFor(event.id, user)).status).toBe(403);
    expect((await ticketsFor(999999)).status).toBe(404);
  });
});
