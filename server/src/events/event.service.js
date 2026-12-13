const { AppError } = require('../shared/errors');
const { toPublicEvent, toEventData, toPaise } = require('./event.mapper');

/** Turns database constraint errors into messages the client can act on. */
function toAppError(error) {
  if (error.code === 'P2002') return new AppError(409, 'An event with this code already exists');
  if (error.code === 'P2003') {
    return new AppError(409, 'This event has bookings and cannot be deleted');
  }
  if (error.code === 'P2025') return new AppError(404, 'Event not found');
  return error;
}

/**
 * Event management rules.
 *
 * @param {{ db: import('@prisma/client').PrismaClient, now: () => Date }} dependencies
 */
function createEventService({ db, now }) {
  return {
    /** Upcoming events matching the filters, soonest first. */
    async search({ name, venue, category, from, to, minPrice, maxPrice } = {}) {
      const events = await db.event.findMany({
        where: {
          // The database collation makes "contains" ignore letter case.
          name: name && { contains: name },
          venue: venue && { contains: venue },
          category,
          startsAt: { gt: now(), gte: from, lte: to },
          pricePaise: {
            gte: minPrice === undefined ? undefined : toPaise(minPrice),
            lte: maxPrice === undefined ? undefined : toPaise(maxPrice),
          },
        },
        orderBy: { startsAt: 'asc' },
      });
      return events.map(toPublicEvent);
    },

    async create(input) {
      try {
        return toPublicEvent(await db.event.create({ data: toEventData(input) }));
      } catch (error) {
        throw toAppError(error);
      }
    },

    async update(id, input) {
      try {
        // Bumping the version makes any booking in progress re-read the new price and date.
        const data = { ...toEventData(input), version: { increment: 1 } };
        return toPublicEvent(await db.event.update({ where: { id }, data }));
      } catch (error) {
        throw toAppError(error);
      }
    },

    async addSeats(id, seats) {
      try {
        // The database does the addition, so simultaneous changes are never lost.
        const data = { seatsAvailable: { increment: seats }, version: { increment: 1 } };
        return toPublicEvent(await db.event.update({ where: { id }, data }));
      } catch (error) {
        throw toAppError(error);
      }
    },

    async remove(id) {
      try {
        await db.event.delete({ where: { id } });
      } catch (error) {
        throw toAppError(error);
      }
    },
  };
}

module.exports = { createEventService };
