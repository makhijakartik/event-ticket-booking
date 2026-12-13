const { AppError } = require('../shared/errors');

/**
 * The earlier booking made with this idempotency key, if this request is a repeat.
 *
 * @param {object} client the database client or a transaction
 * @param {{ userId: number, eventId: number, idempotencyKey?: string }} request
 * @param {string} selection what this request chose
 */
async function findReplay(client, { userId, eventId, idempotencyKey }, selection) {
  if (!idempotencyKey) return null;
  const booking = await client.booking.findUnique({
    where: { userId_idempotencyKey: { userId, idempotencyKey } },
    include: { tier: true },
  });
  if (booking && (booking.eventId !== eventId || booking.selection !== selection)) {
    throw new AppError(409, 'This Idempotency-Key was used for a different booking');
  }
  return booking;
}

/** Saves a confirmed booking. */
const createBooking = (tx, request, data) =>
  tx.booking.create({
    data: {
      userId: request.userId,
      eventId: request.eventId,
      idempotencyKey: request.idempotencyKey,
      ...data,
    },
    include: { tier: true },
  });

/** Every booking also reduces the event's total, which the database calculates itself. */
const takeFromEvent = (tx, eventId, count) =>
  tx.event.update({
    where: { id: eventId },
    data: { seatsAvailable: { decrement: count }, version: { increment: 1 } },
  });

module.exports = { findReplay, createBooking, takeFromEvent };
