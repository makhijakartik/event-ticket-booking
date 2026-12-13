require('dotenv').config();
const { db } = require('../src/db');
const { newTickets } = require('../src/bookings/tickets');

/** Gives ticket IDs to bookings made before tickets existed. Safe to run again. */
async function main() {
  const bookings = await db.booking.findMany({ where: { issuedTickets: { none: {} } } });
  for (const { id, tickets, seatLabels } of bookings) {
    const data = newTickets(tickets, seatLabels).map((ticket) => ({ ...ticket, bookingId: id }));
    await db.ticket.createMany({ data });
  }
  console.log(`Ticket IDs added to ${bookings.length} earlier bookings`);
}

main().finally(() => db.$disconnect());
