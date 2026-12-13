const { AppError } = require('../../shared/errors');
const { TRANSACTION_OPTIONS } = require('../../shared/transaction');
const { VersionConflict } = require('../../shared/optimistic');
const { assertNotStarted, assertTicketCount, assertEnough } = require('../booking.rules');
const { findReplay, createBooking, takeFromEvent } = require('../replay');

/** Tiered seating: optimistic locking on one tier, so other tiers never clash. */
async function bookTiered({ db, now, event, request }) {
  const { tickets, tierId } = request;
  assertTicketCount(tickets);
  const tier = event.tiers.find((candidate) => candidate.id === tierId);
  if (!tier) throw new AppError(400, 'Choose a tier of this event');
  const selection = `tier:${tierId}:${tickets}`;

  const replay = await findReplay(db, request, selection);
  if (replay) return { booking: replay, replayed: true };
  assertNotStarted(event, now());
  assertEnough(tier.seatsAvailable, tickets, tier.name);

  const booking = await db.$transaction(async (tx) => {
    const { count } = await tx.tier.updateMany({
      where: { id: tier.id, version: tier.version },
      data: { seatsAvailable: { decrement: tickets }, version: { increment: 1 } },
    });
    if (count === 0) throw new VersionConflict();
    await takeFromEvent(tx, event.id, tickets);

    return createBooking(tx, request, {
      tickets,
      tierId,
      selection,
      totalPaise: BigInt(tier.pricePaise) * BigInt(tickets),
      bookedAt: now(),
    });
  }, TRANSACTION_OPTIONS);
  return { booking, replayed: false };
}

module.exports = { bookTiered };
