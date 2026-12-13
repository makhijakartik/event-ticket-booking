const { z } = require('zod');
const { MAX_ROWS, MAX_SEATS_PER_ROW } = require('./seats');

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'];
const MAX_SEATS = 100000;
const MAX_PRICE = 1000000;
const MAX_TIERS = 10;

const text = (label, max = 150) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max);

/** A whole number; strings such as "10" are rejected, not converted. */
const wholeNumber = (label, min, max) => {
  const message = `${label} must be a whole number from ${min} to ${max}`;
  return z.number({ error: message }).int(message).min(min, message).max(max, message);
};

const price = z
  .number({ error: 'Price must be a number' })
  .min(0, 'Price cannot be negative')
  .max(MAX_PRICE, 'Price is too large')
  .multipleOf(0.01, 'Price can have at most two decimals');

const details = {
  description: z.string().trim().max(2000, 'Description can have at most 2000 characters').optional(),
  // Upper-cased so "rock-01" and "ROCK-01" are the same code.
  code: text('Event code', 30).toUpperCase(),
  name: text('Name'),
  venue: text('Venue'),
  category: z.enum(CATEGORIES, { error: `Category must be one of: ${CATEGORIES.join(', ')}` }),
  startsAt: z.iso
    .datetime({ offset: true, error: 'Date and time must be ISO 8601 with a time zone' })
    .transform((value) => new Date(value)),
};

const id = wholeNumber('Tier', 1, 2147483647);

/** One to ten tiers with different names. */
const tierList = (shape) =>
  z
    .array(z.object({ name: text('Tier name', 50), price, ...shape }), { error: 'Add at least one tier' })
    .min(1, 'Add at least one tier')
    .max(MAX_TIERS, `No more than ${MAX_TIERS} tiers`)
    .refine(
      (tiers) => new Set(tiers.map((tier) => tier.name.toLowerCase())).size === tiers.length,
      'Tier names must be different',
    );

const createEventSchema = z.preprocess(
  (input) => ({ seatingType: 'general', ...input }),
  z.discriminatedUnion(
    'seatingType',
    [
      z.object({
        ...details,
        seatingType: z.literal('general'),
        price,
        seatsAvailable: wholeNumber('Seats available', 0, MAX_SEATS),
      }),
      z.object({
        ...details,
        seatingType: z.literal('tiered'),
        tiers: tierList({ seats: wholeNumber('Seats', 1, MAX_SEATS) }),
      }),
      z.object({
        ...details,
        seatingType: z.literal('seatmap'),
        tiers: tierList({
          rows: wholeNumber('Rows', 1, MAX_ROWS),
          seatsPerRow: wholeNumber('Seats per row', 1, MAX_SEATS_PER_ROW),
        }),
      }),
    ],
    { error: 'Seating type must be general, tiered or seatmap' },
  ),
);

const updateEventSchema = z
  .object({
    ...details,
    price,
    tiers: z.array(z.object({ id, price })).min(1),
    seatsAvailable: z.never({ error: 'Use add-seats to change the number of seats' }),
    seatingType: z.never({ error: 'Seating type cannot be changed' }),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');

// Which fields are needed depends on the event's seating type; the service checks that.
const addSeatsSchema = z.object({
  seats: wholeNumber('Seats', 1, MAX_SEATS).optional(),
  rows: wholeNumber('Rows', 1, MAX_ROWS).optional(),
  tierId: id.optional(),
});

module.exports = { createEventSchema, updateEventSchema, addSeatsSchema, CATEGORIES };
