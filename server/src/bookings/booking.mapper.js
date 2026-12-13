/** Converts a stored booking to the API form. */
function toPublicBooking(booking) {
  const { id, eventId, tickets, totalPaise, status, bookedAt, tier, seatLabels } = booking;
  return {
    id,
    eventId,
    tickets,
    totalPrice: Number(totalPaise) / 100,
    status: status.toLowerCase(),
    bookedAt,
    ...(tier && { tierName: tier.name }),
    ...(seatLabels && { seats: seatLabels.split('\n') }),
    ticketIds: booking.issuedTickets.map((ticket) => ticket.code),
    ...(booking.status === 'PENDING' && { expiresAt: booking.expiresAt }),
  };
}

/** One row of the admin's ticket list. */
const toTicketRow = ({ code, seatLabel, booking }) => ({
  ticketId: code,
  userId: booking.user.id,
  userName: booking.user.name,
  userEmail: booking.user.email,
  bookingId: booking.id,
  tierName: booking.tier?.name ?? null,
  seat: seatLabel,
  status: booking.status.toLowerCase(),
  bookedAt: booking.bookedAt,
});

module.exports = { toPublicBooking, toTicketRow };
