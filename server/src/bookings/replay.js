const { AppError } = require('../shared/errors');
const { newTickets, BOOKING_DETAILS } = require('./tickets');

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
    include: BOOKING_DETAILS,
  });
  if (booking && (booking.eventId !== eventId || booking.selection !== selection)) {
    throw new AppError(409, 'This Idempotency-Key was used for a different booking');
  }
  return booking;
}

/**
 * Saves a booking. With "expiresAt" it is only a hold awaiting payment, and gets
 * no ticket IDs yet; otherwise it is confirmed with its IDs.
 */
const createBooking = (tx, request, data) =>
  tx.booking.create({
    data: {
      userId: request.userId,
      eventId: request.eventId,
      idempotencyKey: request.idempotencyKey,
      ...data,
      ...(request.expiresAt
        ? { status: 'PENDING', expiresAt: request.expiresAt }
        : { issuedTickets: { createMany: { data: newTickets(data.tickets, data.seatLabels) } } }),
    },
    include: BOOKING_DETAILS,
  });

/** Every booking also reduces the event's total, which the database calculates itself. */
const takeFromEvent = (tx, eventId, count) =>
  tx.event.update({
    where: { id: eventId },
    data: { seatsAvailable: { decrement: count }, version: { increment: 1 } },
  });

module.exports = { findReplay, createBooking, takeFromEvent };
