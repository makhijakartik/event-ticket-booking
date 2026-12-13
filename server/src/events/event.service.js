const { AppError } = require('../shared/errors');
const { TRANSACTION_OPTIONS } = require('../shared/transaction');
const { toPublicEvent, toPaise, toRupees } = require('./event.mapper');
const { seatLabel, seatRows, MAX_ROWS } = require('./seats');

/** What an event is loaded with to be shown. Picture data is not loaded. */
const WITH_TIERS = {
  tiers: { orderBy: { id: 'asc' } },
  image: { select: { updatedAt: true } },
};

/** An event must be saved with a start time that is still ahead. */
function assertInFuture(startsAt, now) {
  if (startsAt <= now) throw new AppError(400, 'Date and time must be in the future');
}

/** Turns database constraint errors into messages the client can act on. */
function toAppError(error) {
  if (error.code === 'P2002') return new AppError(409, 'An event with this code already exists');
  if (error.code === 'P2003') {
    return new AppError(409, 'This event has bookings and cannot be deleted');
  }
  if (error.code === 'P2025') return new AppError(404, 'Event not found');
  return error;
}

/** The database fields for a new event, including its tiers and seats. */
function toNewEvent({ seatingType, price, seatsAvailable, tiers, ...details }) {
  if (seatingType === 'general') {
    return { ...details, pricePaise: toPaise(price), seatsAvailable };
  }
  const records = tiers.map((tier) => {
    const seats = seatingType === 'seatmap' ? tier.rows * tier.seatsPerRow : tier.seats;
    return {
      name: tier.name,
      pricePaise: toPaise(tier.price),
      seatsAvailable: seats,
      ...(seatingType === 'seatmap' && {
        seats: { createMany: { data: seatRows(1, tier.rows, tier.seatsPerRow) } },
      }),
    };
  });
  return {
    ...details,
    seatingType: seatingType.toUpperCase(),
    pricePaise: Math.min(...records.map((tier) => tier.pricePaise)),
    seatsAvailable: records.reduce((total, tier) => total + tier.seatsAvailable, 0),
    tiers: { create: records },
  };
}

async function findEvent(client, id) {
  const event = await client.event.findUnique({ where: { id }, include: WITH_TIERS });
  if (!event) throw new AppError(404, 'Event not found');
  return event;
}

function findTier(event, tierId) {
  const tier = event.tiers.find((candidate) => candidate.id === tierId);
  if (!tier) throw new AppError(400, 'Choose a tier of this event');
  return tier;
}

/** Adds rows to one seat map section and returns how many seats that made. */
async function addRows(tx, tierId, rows) {
  // Lock the section so two admins cannot create the same row.
  await tx.$queryRaw`SELECT id FROM Tier WHERE id = ${tierId} FOR UPDATE`;
  const { _max } = await tx.seat.aggregate({ where: { tierId }, _max: { row: true, number: true } });
  if (_max.row + rows > MAX_ROWS) {
    throw new AppError(400, `A section can have at most ${MAX_ROWS} rows`);
  }
  const data = seatRows(_max.row + 1, rows, _max.number).map((seat) => ({ ...seat, tierId }));
  await tx.seat.createMany({ data });
  return data.length;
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
        include: WITH_TIERS,
        orderBy: { startsAt: 'asc' },
      });
      return events.map(toPublicEvent);
    },

    /** Events that have started, latest first, with seats sold and money taken. */
    async history() {
      const events = await db.event.findMany({
        where: { startsAt: { lte: now() } },
        orderBy: { startsAt: 'desc' },
      });
      // One grouped query, not one per event. Cancelled bookings are not sales.
      const sales = await db.booking.groupBy({
        by: ['eventId'],
        where: { status: 'CONFIRMED', eventId: { in: events.map((event) => event.id) } },
        // totalPaise is what was paid at the time, whatever the price is now.
        _sum: { tickets: true, totalPaise: true },
      });
      const salesByEvent = new Map(sales.map((row) => [row.eventId, row._sum]));

      return events.map(({ id, code, name, venue, category, startsAt, pricePaise, seatsAvailable }) => {
        const seatsSold = salesByEvent.get(id)?.tickets ?? 0;
        return {
          id,
          code,
          name,
          venue,
          category,
          startsAt,
          price: toRupees(pricePaise),
          seatsSold,
          totalSeats: seatsSold + seatsAvailable,
          revenue: toRupees(Number(salesByEvent.get(id)?.totalPaise ?? 0)),
        };
      });
    },

    /** Every seat of a seat map event, grouped by section. */
    async seatLayout(id) {
      const event = await db.event.findUnique({
        where: { id },
        include: {
          tiers: {
            orderBy: { id: 'asc' },
            include: {
              seats: {
                orderBy: [{ row: 'asc' }, { number: 'asc' }],
                include: { booking: { select: { status: true } } },
              },
            },
          },
        },
      });
      if (!event) throw new AppError(404, 'Event not found');
      if (event.seatingType !== 'SEATMAP') throw new AppError(400, 'This event has no seat map');

      return event.tiers.map(({ id: tierId, name, pricePaise, seats }) => ({
        id: tierId,
        name,
        price: toRupees(pricePaise),
        seats: seats.map((seat) => ({
          id: seat.id,
          row: seat.row,
          number: seat.number,
          label: seatLabel(seat),
          available: seat.bookingId === null,
          ...(seat.booking?.status === 'PENDING' && { held: true }),
        })),
      }));
    },

    async create(input) {
      assertInFuture(input.startsAt, now());
      try {
        const data = toNewEvent(input);
        return toPublicEvent(await db.event.create({ data, include: WITH_TIERS }));
      } catch (error) {
        throw toAppError(error);
      }
    },

    async update(id, { price, tiers, ...details }) {
      if (details.startsAt) assertInFuture(details.startsAt, now());
      try {
        return await db.$transaction(async (tx) => {
          const event = await findEvent(tx, id);
          const general = event.seatingType === 'GENERAL';
          if (general && tiers) throw new AppError(400, 'This event has no tiers');
          if (!general && price !== undefined) {
            throw new AppError(400, 'Set the price on each tier of this event');
          }

          const prices = new Map(event.tiers.map((tier) => [tier.id, tier.pricePaise]));
          for (const change of tiers ?? []) {
            findTier(event, change.id);
            prices.set(change.id, toPaise(change.price));
          }
          // Bumping versions makes bookings in progress re-read the new price and date.
          for (const [tierId, pricePaise] of prices) {
            await tx.tier.update({
              where: { id: tierId },
              data: { pricePaise, version: { increment: 1 } },
            });
          }
          const updated = await tx.event.update({
            where: { id },
            data: {
              ...details,
              // An empty description removes it.
              description: details.description === '' ? null : details.description,
              pricePaise: general
                ? price === undefined ? undefined : toPaise(price)
                : Math.min(...prices.values()),
              version: { increment: 1 },
            },
            include: WITH_TIERS,
          });
          return toPublicEvent(updated);
        }, TRANSACTION_OPTIONS);
      } catch (error) {
        throw toAppError(error);
      }
    },

    async addSeats(id, { seats, rows, tierId }) {
      return db.$transaction(async (tx) => {
        const event = await findEvent(tx, id);
        const seatmap = event.seatingType === 'SEATMAP';
        const amount = seatmap ? rows : seats;
        if (amount === undefined) {
          throw new AppError(400, `Say how many ${seatmap ? 'rows' : 'seats'} to add`);
        }

        let added = amount;
        if (event.seatingType !== 'GENERAL') {
          findTier(event, tierId);
          if (seatmap) added = await addRows(tx, tierId, rows);
          await tx.tier.update({
            where: { id: tierId },
            data: { seatsAvailable: { increment: added }, version: { increment: 1 } },
          });
        }
        // The database does the addition, so simultaneous changes are never lost.
        const updated = await tx.event.update({
          where: { id },
          data: { seatsAvailable: { increment: added }, version: { increment: 1 } },
          include: WITH_TIERS,
        });
        return toPublicEvent(updated);
      }, TRANSACTION_OPTIONS);
    },

    async setImage(id, image) {
      await findEvent(db, id);
      await db.eventImage.upsert({
        where: { eventId: id },
        update: image,
        create: { eventId: id, ...image },
      });
      return toPublicEvent(await findEvent(db, id));
    },

    async removeImage(id) {
      await db.eventImage.deleteMany({ where: { eventId: id } });
      return toPublicEvent(await findEvent(db, id));
    },

    async getImage(id) {
      const image = await db.eventImage.findUnique({ where: { eventId: id } });
      if (!image) throw new AppError(404, 'This event has no image');
      return image;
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
