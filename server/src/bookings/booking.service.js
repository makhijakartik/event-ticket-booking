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
  async function attemptBooking({ userId, eventId, tickets }) {
    // Read outside the transaction so every retry sees the latest committed row.
    const event = await db.event.findUnique({ where: { id: eventId } });
    assertBookable(event, tickets, now());

    return db.$transaction(async (tx) => {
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
          bookedAt: now(),
        },
      });
    }, TRANSACTION_OPTIONS);
  }

  return {
    async book(request) {
      return toPublicBooking(await retryOnConflict(() => attemptBooking(request)));
    },
  };
}

module.exports = { createBookingService };
