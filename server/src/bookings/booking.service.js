const { AppError } = require('../shared/errors');
const { retryOnConflict, VersionConflict } = require('../shared/optimistic');
const { TRANSACTION_OPTIONS } = require('../shared/transaction');
const { assertCancellable } = require('./booking.rules');
const { toPublicBooking } = require('./booking.mapper');
const { cancelInTransaction } = require('./cancelBooking');
const { bookGeneral } = require('./strategies/general');
const { bookTiered } = require('./strategies/tiered');
const { bookSeats } = require('./strategies/seatmap');

// Each seating type has its own booking and locking strategy.
const STRATEGIES = { GENERAL: bookGeneral, TIERED: bookTiered, SEATMAP: bookSeats };

/**
 * Booking rules.
 *
 * @param {{ db: import('@prisma/client').PrismaClient, now: () => Date }} dependencies
 */
function createBookingService({ db, now }) {
  async function attemptBooking(request) {
    // Read outside any transaction so every retry sees the latest committed row.
    const event = await db.event.findUnique({
      where: { id: request.eventId },
      include: { tiers: true },
    });
    if (!event) throw new AppError(404, 'Event not found');
    try {
      return await STRATEGIES[event.seatingType]({ db, now, event, request });
    } catch (error) {
      // A copy of this request saved first; the next attempt returns its booking.
      if (error.code === 'P2002' && request.idempotencyKey) throw new VersionConflict();
      throw error;
    }
  }

  return {
    async listForUser(userId) {
      const bookings = await db.booking.findMany({
        where: { userId },
        orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
        include: {
          tier: true,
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
        include: { event: true, tier: true },
      });
      assertCancellable(booking, userId, now());

      await retryOnConflict(() =>
        db.$transaction((tx) => cancelInTransaction(tx, booking), TRANSACTION_OPTIONS),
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
