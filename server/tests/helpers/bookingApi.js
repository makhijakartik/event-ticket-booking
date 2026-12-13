const request = require('supertest');
const { db } = require('../../src/db');
const { createUser } = require('./fixtures');

/** Small client for the booking tests, bound to one running server. */
function bookingApi(server) {
  const book = (user, eventId, body, key) =>
    request(server)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', user.auth)
      .set(key ? { 'Idempotency-Key': key } : {})
      .send(body);
  const cancel = (user, bookingId) =>
    request(server).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', user.auth);

  /** Creates an event through the API and returns it. */
  async function createSeatingEvent(body) {
    const admin = await createUser('ADMIN');
    const response = await request(server)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send(body);
    return response.body.event;
  }

  return { book, cancel, createSeatingEvent };
}

const createUsers = (count) => Promise.all(Array.from({ length: count }, () => createUser()));
const countByStatus = (responses) =>
  responses.reduce((counts, { status }) => ({ ...counts, [status]: (counts[status] ?? 0) + 1 }), {});
const eventRow = (id) =>
  db.event.findUnique({ where: { id }, include: { tiers: { orderBy: { id: 'asc' } } } });

module.exports = { bookingApi, createUsers, countByStatus, eventRow };
