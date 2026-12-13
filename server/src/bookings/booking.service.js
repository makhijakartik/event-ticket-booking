const { AppError } = require('../shared/errors');
const { retryOnConflict, VersionConflict } = require('../shared/optimistic');
const { TRANSACTION_OPTIONS } = require('../shared/transaction');
const { assertCancellable } = require('./booking.rules');
const { toPublicBooking, toTicketRow } = require('./booking.mapper');
const { BOOKING_DETAILS } = require('./tickets');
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

  /** Adds that places may free up, when some are only held for payment. */
  async function explainHolds(error, eventId) {
    const soldOut = /sold out|seats? left/.test(error.message);
    if (soldOut && (await db.booking.count({ where: { eventId, status: 'PENDING' } }))) {
      return new AppError(409, `${error.message}. Some are held for payment and may free up`);
    }
    return error;
  }

  return {
    async listForUser(userId) {
      const bookings = await db.booking.findMany({
        // Holds awaiting payment are not bookings yet.
        where: { userId, status: { not: 'PENDING' } },
        orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
        include: {
          ...BOOKING_DETAILS,
          event: { select: { id: true, code: true, name: true, venue: true, startsAt: true } },
        },
      });
      return bookings.map((booking) => ({
        ...toPublicBooking(booking),
        event: booking.event,
        cancellable: booking.status === 'CONFIRMED' && booking.event.startsAt > now(),
      }));
    },

    /** Every ticket issued for an event, with who booked it. */
    async listTickets(eventId) {
      const event = await db.event.findUnique({ where: { id: eventId }, select: { id: true } });
      if (!event) throw new AppError(404, 'Event not found');
      const tickets = await db.ticket.findMany({
        where: { booking: { eventId } },
        orderBy: { id: 'asc' },
        include: {
          booking: { include: { tier: true, user: { select: { id: true, name: true, email: true } } } },
        },
      });
      return tickets.map(toTicketRow);
    },

    async cancel({ userId, bookingId }) {
      const booking = await db.booking.findUnique({
        where: { id: bookingId },
        include: { event: true, ...BOOKING_DETAILS },
      });
      assertCancellable(booking, userId, now());

      await retryOnConflict(() =>
        db.$transaction((tx) => cancelInTransaction(tx, booking), TRANSACTION_OPTIONS),
      );
      return toPublicBooking({ ...booking, status: 'CANCELLED' });
    },

    /**
     * Takes the places. With "request.expiresAt" the result is a hold.
     *
     * @returns {Promise<{ booking: object, replayed: boolean }>}
     */
    async book(request) {
      try {
        const { booking, replayed } = await retryOnConflict(() => attemptBooking(request));
        return { booking: toPublicBooking(booking), replayed };
      } catch (error) {
        throw await explainHolds(error, request.eventId);
      }
    },
  };
}

module.exports = { createBookingService };
