const { AppError } = require('../shared/errors');
const { assertBookable } = require('./booking.rules');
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
    /** @returns {Promise<{ booking: object, replayed: boolean }>} */
    async book(request) {
      const { booking, replayed } = await retryOnConflict(() => attemptBooking(request));
      return { booking: toPublicBooking(booking), replayed };
    },
  };
}

module.exports = { createBookingService };
