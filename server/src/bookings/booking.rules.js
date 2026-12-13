const { AppError } = require('../shared/errors');

/** Throws if this many tickets cannot be booked for the event right now. */
function assertBookable(event, tickets, now) {
  if (!event) throw new AppError(404, 'Event not found');
  if (event.startsAt <= now) throw new AppError(409, 'This event has already started');
  if (event.seatsAvailable === 0) throw new AppError(409, 'This event is sold out');
  if (tickets > event.seatsAvailable) {
    const seats = event.seatsAvailable === 1 ? 'seat' : 'seats';
    throw new AppError(409, `Only ${event.seatsAvailable} ${seats} left`);
  }
}

/** Throws unless this user may cancel this booking right now. */
function assertCancellable(booking, userId, now) {
  if (!booking) throw new AppError(404, 'Booking not found');
  if (booking.userId !== userId) throw new AppError(403, 'You can only cancel your own bookings');
  if (booking.status === 'CANCELLED') throw new AppError(409, 'This booking is already cancelled');
  if (booking.event.startsAt <= now) throw new AppError(409, 'This event has already started');
}

module.exports = { assertBookable, assertCancellable };
