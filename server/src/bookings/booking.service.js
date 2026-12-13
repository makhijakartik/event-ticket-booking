const { assertBookable } = require('./booking.rules');
const { toPublicBooking } = require('./booking.mapper');

/**
 * Booking rules.
 *
 * @param {{ db: import('@prisma/client').PrismaClient, now: () => Date }} dependencies
 */
function createBookingService({ db, now }) {
  return {
    async book({ userId, eventId, tickets }) {
      const event = await db.event.findUnique({ where: { id: eventId } });
      assertBookable(event, tickets, now());

      await db.event.update({
        where: { id: eventId },
        data: { seatsAvailable: event.seatsAvailable - tickets },
      });
      const booking = await db.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPaise: BigInt(event.pricePaise) * BigInt(tickets),
          bookedAt: now(),
        },
      });
      return toPublicBooking(booking);
    },
  };
}

module.exports = { createBookingService };
