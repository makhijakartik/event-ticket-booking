const { AppError } = require('../shared/errors');
const { retryOnConflict } = require('../shared/optimistic');
const { TRANSACTION_OPTIONS } = require('../shared/transaction');
const { releasePlaces } = require('./cancelBooking');
const { toPublicBooking } = require('./booking.mapper');
const { newTickets, BOOKING_DETAILS } = require('./tickets');

const HOLD_SECONDS = 60;
const EXPIRED = 'Your time ran out and the seats were released';

/**
 * Holds places while the customer pays. A hold is not a database lock: it is a
 * PENDING booking with an expiry time. The locking strategies are only needed
 * for the instant in which it is created.
 */
function createHoldService({ db, now, bookingService }) {
  /** Gives a hold's places back and removes it. Does nothing if it was paid. */
  const drop = (hold) =>
    retryOnConflict(() =>
      db.$transaction(async (tx) => {
        // Claiming the row first means payment and expiry cannot both win.
        const { count } = await tx.booking.updateMany({
          where: { id: hold.id, status: 'PENDING' },
          data: { status: 'CANCELLED' },
        });
        if (count === 0) return;
        await releasePlaces(tx, hold);
        await tx.booking.delete({ where: { id: hold.id } });
      }, TRANSACTION_OPTIONS),
    );

  const dropAll = async (where) => {
    const holds = await db.booking.findMany({ where: { ...where, status: 'PENDING' } });
    for (const hold of holds) await drop(hold);
  };

  const findOwn = async (userId, bookingId) => {
    const booking = await db.booking.findUnique({
      where: { id: bookingId },
      include: BOOKING_DETAILS,
    });
    if (booking && booking.userId !== userId) {
      throw new AppError(403, 'You can only pay for your own bookings');
    }
    return booking;
  };

  const withTimeLeft = (booking) => ({
    ...booking,
    secondsLeft: Math.max(0, Math.ceil((booking.expiresAt - now()) / 1000)),
  });

  return {
    /** Runs before requests, so an expired hold is never seen as taken. */
    releaseExpired: () => dropAll({ expiresAt: { lte: now() } }),

    async hold(request) {
      // One hold per user per event, so nobody can collect seats without paying.
      const others = { userId: request.userId, eventId: request.eventId };
      await dropAll(
        request.idempotencyKey
          ? { ...others, NOT: { idempotencyKey: request.idempotencyKey } }
          : others,
      );
      const expiresAt = new Date(now().getTime() + HOLD_SECONDS * 1000);
      const { booking, replayed } = await bookingService.book({ ...request, expiresAt });
      return { hold: withTimeLeft(booking), replayed };
    },

    /** Turns a hold into a confirmed booking. Safe to repeat. */
    async pay({ userId, bookingId }) {
      const hold = await findOwn(userId, bookingId);
      if (!hold) throw new AppError(409, EXPIRED);

      await db.$transaction(async (tx) => {
        const { count } = await tx.booking.updateMany({
          where: { id: bookingId, status: 'PENDING', expiresAt: { gt: now() } },
          data: { status: 'CONFIRMED', expiresAt: null, bookedAt: now() },
        });
        if (count === 0) return;
        const data = newTickets(hold.tickets, hold.seatLabels).map((t) => ({ ...t, bookingId }));
        await tx.ticket.createMany({ data });
      }, TRANSACTION_OPTIONS);

      const booking = await findOwn(userId, bookingId);
      if (booking?.status !== 'CONFIRMED') throw new AppError(409, EXPIRED);
      return toPublicBooking(booking);
    },

    async release({ userId, bookingId }) {
      const hold = await findOwn(userId, bookingId);
      if (hold) await drop(hold);
    },
  };
}

module.exports = { createHoldService };
