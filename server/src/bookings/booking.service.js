const { AppError } = require('../shared/errors');
const { assertBookable, assertCancellable } = require('./booking.rules');
const { toPublicBooking } = require('./booking.mapper');
const { retryOnConflict, VersionConflict } = require('../shared/optimistic');

// Allows requests to queue for a database connection during a rush.
const TRANSACTION_OPTIONS = { maxWait: 10000, timeout: 10000 };

/**
 * Booking rules.
 *
 * Seats use optimistic locking: nothing is locked while reading, and the
 * update only applies if the event's version is still the one that was read.
 *
 * @param {{ db: import('@prisma/client').PrismaClient, now: () => Date }} dependencies
 */
function createBookingService({ db, now }) {
  /** The earlier booking made with this key, if this request is a repeat. */
  async function findReplay({ userId, eventId, tickets, idempotencyKey }) {
    if (!idempotencyKey) return null;
    const booking = await db.booking.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
    });
    if (booking && (booking.eventId !== eventId || booking.tickets !== tickets)) {
      throw new AppError(409, 'This Idempotency-Key was used for a different booking');
    }
    return booking;
  }

  async function attemptBooking(request) {
    const { userId, eventId, tickets, idempotencyKey } = request;
    // Read outside the transaction so every retry sees the latest committed row.
    const event = await db.event.findUnique({ where: { id: eventId } });
    // Looked up after the event, so a repeat is never answered with "sold out".
    const replay = await findReplay(request);
    if (replay) return { booking: replay, replayed: true };
    assertBookable(event, tickets, now());

    const booking = await db.$transaction(async (tx) => {
      const { count } = await tx.event.updateMany({
        where: { id: eventId, version: event.version },
        data: { seatsAvailable: { decrement: tickets }, version: { increment: 1 } },
      });
      if (count === 0) throw new VersionConflict();

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPaise: BigInt(event.pricePaise) * BigInt(tickets),
          idempotencyKey,
          bookedAt: now(),
        },
      });
    }, TRANSACTION_OPTIONS);
    return { booking, replayed: false };
  }

  return {
    async listForUser(userId) {
      const bookings = await db.booking.findMany({
        where: { userId },
        orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
        include: {
          event: { select: { id: true, code: true, name: true, venue: true, startsAt: true } },
        },
      });
      return bookings.map((booking) => ({
        ...toPublicBooking(booking),
        event: booking.event,
        cancellable: booking.status === 'CONFIRMED' && booking.event.startsAt > now(),
      }));
    },

    async cancel({ userId, bookingId }) {
      const booking = await db.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });
      assertCancellable(booking, userId, now());

      await retryOnConflict(() =>
        db.$transaction(async (tx) => {
          // The status condition lets only one of several simultaneous cancels through.
          const { count } = await tx.booking.updateMany({
            where: { id: bookingId, status: 'CONFIRMED' },
            data: { status: 'CANCELLED' },
          });
          if (count === 0) throw new AppError(409, 'This booking is already cancelled');

          await tx.event.update({
            where: { id: booking.eventId },
            data: { seatsAvailable: { increment: booking.tickets }, version: { increment: 1 } },
          });
        }, TRANSACTION_OPTIONS),
      );
      return toPublicBooking({ ...booking, status: 'CANCELLED' });
    },

    /** @returns {Promise<{ booking: object, replayed: boolean }>} */
    async book(request) {
      const { booking, replayed } = await retryOnConflict(() => attemptBooking(request));
      return { booking: toPublicBooking(booking), replayed };
    },
  };
}

module.exports = { createBookingService };
