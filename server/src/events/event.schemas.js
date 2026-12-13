const { z } = require('zod');

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'];
const MAX_SEATS = 100000;
const MAX_PRICE = 1000000;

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

const fields = {
  // Upper-cased so "rock-01" and "ROCK-01" are the same code.
  code: text('Event code', 30).toUpperCase(),
  name: text('Name'),
  venue: text('Venue'),
  category: z.enum(CATEGORIES, { error: `Category must be one of: ${CATEGORIES.join(', ')}` }),
  startsAt: z.iso
    .datetime({ offset: true, error: 'Date and time must be ISO 8601 with a time zone' })
    .transform((value) => new Date(value)),
  price,
};

const createEventSchema = z.object({
  ...fields,
  seatsAvailable: wholeNumber('Seats available', 0, MAX_SEATS),
});

const updateEventSchema = z
  .object({
    ...fields,
    seatsAvailable: z.never({ error: 'Use add-seats to change the number of seats' }),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');

const addSeatsSchema = z.object({ seats: wholeNumber('Seats', 1, MAX_SEATS) });

module.exports = { createEventSchema, updateEventSchema, addSeatsSchema, wholeNumber, CATEGORIES, MAX_SEATS };
