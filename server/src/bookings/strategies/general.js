const { TRANSACTION_OPTIONS } = require('../../shared/transaction');
const { VersionConflict } = require('../../shared/optimistic');
const { assertNotStarted, assertTicketCount, assertEnough } = require('../booking.rules');
const { findReplay, createBooking } = require('../replay');

/** General admission: optimistic locking on the event's version. */
async function bookGeneral({ db, now, event, request }) {
  const { tickets } = request;
  assertTicketCount(tickets);
  const selection = `general:${tickets}`;

  // Looked up after the event was read, so a repeat is never answered with "sold out".
  const replay = await findReplay(db, request, selection);
  if (replay) return { booking: replay, replayed: true };
  assertNotStarted(event, now());
  assertEnough(event.seatsAvailable, tickets);

  const booking = await db.$transaction(async (tx) => {
    const { count } = await tx.event.updateMany({
      where: { id: event.id, version: event.version },
      data: { seatsAvailable: { decrement: tickets }, version: { increment: 1 } },
    });
    if (count === 0) throw new VersionConflict();

    return createBooking(tx, request, {
      tickets,
      selection,
      totalPaise: BigInt(event.pricePaise) * BigInt(tickets),
      bookedAt: now(),
    });
  }, TRANSACTION_OPTIONS);
  return { booking, replayed: false };
}

module.exports = { bookGeneral };
