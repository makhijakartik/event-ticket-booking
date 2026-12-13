const { AppError } = require('../shared/errors');

/** Puts a cancelled booking's places back. Lock order: seats, tiers, then event. */
async function releasePlaces(tx, booking) {
  const perTier = new Map(booking.tierId ? [[booking.tierId, booking.tickets]] : []);
  const seats = await tx.seat.findMany({ where: { bookingId: booking.id } });
  if (seats.length > 0) {
    await tx.seat.updateMany({ where: { bookingId: booking.id }, data: { bookingId: null } });
    for (const { tierId } of seats) perTier.set(tierId, (perTier.get(tierId) ?? 0) + 1);
  }
  for (const [tierId, count] of [...perTier].sort(([a], [b]) => a - b)) {
    await tx.tier.update({
      where: { id: tierId },
      data: { seatsAvailable: { increment: count }, version: { increment: 1 } },
    });
  }
  await tx.event.update({
    where: { id: booking.eventId },
    data: { seatsAvailable: { increment: booking.tickets }, version: { increment: 1 } },
  });
}

/** Marks the booking cancelled and releases its places, exactly once. */
async function cancelInTransaction(tx, booking) {
  // The status condition lets only one of several simultaneous cancels through.
  const { count } = await tx.booking.updateMany({
    where: { id: booking.id, status: 'CONFIRMED' },
    data: { status: 'CANCELLED' },
  });
  if (count === 0) throw new AppError(409, 'This booking is already cancelled');
  await releasePlaces(tx, booking);
}

module.exports = { cancelInTransaction, releasePlaces };
