/** Converts a stored booking to the API form. */
function toPublicBooking({ id, eventId, tickets, totalPaise, status, bookedAt, tier, seatLabels }) {
  return {
    id,
    eventId,
    tickets,
    totalPrice: Number(totalPaise) / 100,
    status: status.toLowerCase(),
    bookedAt,
    ...(tier && { tierName: tier.name }),
    ...(seatLabels && { seats: seatLabels.split('\n') }),
  };
}

module.exports = { toPublicBooking };
