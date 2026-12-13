const { Prisma } = require('@prisma/client');
const { AppError } = require('../../shared/errors');
const { TRANSACTION_OPTIONS } = require('../../shared/transaction');
const { seatLabel } = require('../../events/seats');
const { assertNotStarted } = require('../booking.rules');
const { findReplay, createBooking, takeFromEvent } = require('../replay');

/** The requested seats in id order, after checking they all belong to the event. */
async function findSeats(db, eventId, seatIds) {
  const seats = await db.seat.findMany({
    where: { id: { in: seatIds }, tier: { eventId } },
    include: { tier: true },
    orderBy: { id: 'asc' },
  });
  if (seats.length !== seatIds.length) throw new AppError(400, 'Choose seats of this event');
  return seats;
}

const nameOf = (seat) => `${seat.tier.name} ${seatLabel(seat)}`;

/** Says whether the unavailable seats are sold or only being paid for. */
async function takenError(tx, rows, seats) {
  const pending = await tx.booking.findMany({
    where: { id: { in: rows.map((row) => row.bookingId) }, status: 'PENDING' },
    select: { id: true },
  });
  const held = new Set(pending.map((booking) => booking.id));
  const taken = new Set(rows.map((row) => row.id));
  const names = seats.filter((seat) => taken.has(seat.id)).map(nameOf).join(', ');
  const soldAlready = rows.some((row) => !held.has(row.bookingId));
  const reason = soldAlready ? 'Already booked' : 'Being paid for by someone else';
  return new AppError(409, `${reason}: ${names}`);
}

/** Reduces each section by the seats taken and returns their total price. */
async function takeFromTiers(tx, seats) {
  const perTier = new Map();
  for (const { tierId } of seats) perTier.set(tierId, (perTier.get(tierId) ?? 0) + 1);

  let totalPaise = 0n;
  // Always in id order, like the seats, so two bookings cannot wait on each other.
  for (const [tierId, count] of [...perTier].sort(([a], [b]) => a - b)) {
    const tier = await tx.tier.update({
      where: { id: tierId },
      data: { seatsAvailable: { decrement: count }, version: { increment: 1 } },
    });
    totalPaise += BigInt(tier.pricePaise) * BigInt(count);
  }
  return totalPaise;
}

/**
 * Exact seats: pessimistic locking. The chosen rows are locked before they
 * are checked, so nobody else can take them until this booking finishes.
 */
async function bookSeats({ db, now, event, request }) {
  const { seatIds, tickets } = request;
  if (!seatIds) throw new AppError(400, 'Choose at least one seat');
  if (tickets !== undefined && tickets !== seatIds.length) {
    throw new AppError(400, 'Tickets must match the number of seats');
  }
  const seats = await findSeats(db, event.id, seatIds);
  const ids = seats.map((seat) => seat.id);
  const selection = `seats:${ids.join(',')}`;
  assertNotStarted(event, now());

  return db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw`
      SELECT id, bookingId FROM Seat WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;

    // Checked after locking: a copy of this request may just have taken these seats.
    const replay = await findReplay(tx, request, selection);
    if (replay) return { booking: replay, replayed: true };

    const taken = locked.filter((row) => row.bookingId !== null);
    if (taken.length > 0) throw await takenError(tx, taken, seats);

    const totalPaise = await takeFromTiers(tx, seats);
    await takeFromEvent(tx, event.id, ids.length);
    const booking = await createBooking(tx, request, {
      tickets: ids.length,
      selection,
      seatLabels: seats.map(nameOf).join('\n'),
      totalPaise,
      bookedAt: now(),
    });
    await tx.seat.updateMany({ where: { id: { in: ids } }, data: { bookingId: booking.id } });
    return { booking, replayed: false };
  }, TRANSACTION_OPTIONS);
}

module.exports = { bookSeats };
