/** Converts a stored booking to the API form. */
const toPublicBooking = ({ id, eventId, tickets, totalPaise, status, bookedAt }) => ({
  id,
  eventId,
  tickets,
  totalPrice: Number(totalPaise) / 100,
  status: status.toLowerCase(),
  bookedAt,
});

module.exports = { toPublicBooking };
