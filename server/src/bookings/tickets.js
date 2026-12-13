const { randomBytes } = require('crypto');

/** Random, so one ticket ID cannot be guessed from another. */
const newTicketCode = () => `TKT-${randomBytes(8).toString('hex').toUpperCase()}`;

/** The ticket rows for a booking; seat map tickets remember their seat. */
const newTickets = (count, seatLabels) => {
  const seats = seatLabels?.split('\n') ?? [];
  return Array.from({ length: count }, (_, i) => ({
    code: newTicketCode(),
    seatLabel: seats[i] ?? null,
  }));
};

/** What a booking is loaded with whenever it is shown. */
const BOOKING_DETAILS = { tier: true, issuedTickets: { orderBy: { id: 'asc' } } };

module.exports = { newTickets, BOOKING_DETAILS };
