const { AppError } = require('../shared/errors');
const { TICKETS_MESSAGE } = require('./booking.schemas');

function assertNotStarted(event, now) {
  if (event.startsAt <= now) throw new AppError(409, 'This event has already started');
}

function assertTicketCount(tickets) {
  if (tickets === undefined) throw new AppError(400, TICKETS_MESSAGE);
}

/**
 * Throws if there are not enough places left.
 *
 * @param {number} available
 * @param {number} tickets
 * @param {string} [tierName] mentioned in the message for tiered events
 */
function assertEnough(available, tickets, tierName) {
  const subject = tierName ?? 'This event';
  if (available === 0) throw new AppError(409, `${subject} is sold out`);
  if (tickets > available) {
    const seats = available === 1 ? 'seat' : 'seats';
    const kind = tierName ? `${tierName} ` : '';
    throw new AppError(409, `Only ${available} ${kind}${seats} left`);
  }
}

/** Throws unless this user may cancel this booking right now. */
function assertCancellable(booking, userId, now) {
  if (!booking) throw new AppError(404, 'Booking not found');
  if (booking.userId !== userId) throw new AppError(403, 'You can only cancel your own bookings');
  if (booking.status === 'CANCELLED') throw new AppError(409, 'This booking is already cancelled');
  if (booking.status === 'PENDING') throw new AppError(409, 'Complete or cancel the payment first');
  assertNotStarted(booking.event, now);
}

module.exports = { assertNotStarted, assertTicketCount, assertEnough, assertCancellable };
