const { z } = require('zod');

const TICKETS_MESSAGE = 'Tickets must be a whole number of at least 1';
const MAX_SEATS_PER_BOOKING = 20;

const id = z.number({ error: 'Invalid selection' }).int().min(1).max(2147483647);

// Which fields are required depends on the event's seating type.
const bookSchema = z.object({
  tickets: z
    .number({ error: TICKETS_MESSAGE })
    .int(TICKETS_MESSAGE)
    .min(1, TICKETS_MESSAGE)
    .optional(),
  tierId: id.optional(),
  seatIds: z
    .array(id, { error: 'Choose at least one seat' })
    .min(1, 'Choose at least one seat')
    .max(MAX_SEATS_PER_BOOKING, `No more than ${MAX_SEATS_PER_BOOKING} seats at a time`)
    .refine((ids) => new Set(ids).size === ids.length, 'Each seat can only be chosen once')
    .optional(),
});

const idempotencyKeySchema = z.string().max(64, 'Idempotency-Key is too long').optional();

module.exports = { bookSchema, idempotencyKeySchema, TICKETS_MESSAGE };
