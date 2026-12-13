const { z } = require('zod');
const { CATEGORIES } = require('./event.schemas');

const DAY_END = 'T23:59:59.999Z';

/** Accepts a full ISO date-time, or a date that covers the whole day in UTC. */
const dateBound = (label, time) =>
  z
    .union([z.iso.date(), z.iso.datetime({ offset: true })], {
      error: `${label} must be an ISO date`,
    })
    .transform((value) => new Date(value.length === 10 ? `${value}${time}` : value));

const priceBound = (label) =>
  z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, `${label} must be a positive number`)
    .transform(Number);

const filters = z.object({
  name: z.string({ error: 'Name must be given once' }).optional(),
  venue: z.string({ error: 'Venue must be given once' }).optional(),
  category: z.enum(CATEGORIES, { error: 'Unknown category' }).optional(),
  from: dateBound('From', 'T00:00:00.000Z').optional(),
  to: dateBound('To', DAY_END).optional(),
  minPrice: priceBound('Minimum price').optional(),
  maxPrice: priceBound('Maximum price').optional(),
});

/** Search forms send empty strings for untouched fields; ignore those. */
const searchSchema = z
  .preprocess(
    (query) => Object.fromEntries(Object.entries(query).filter(([, value]) => value !== '')),
    filters,
  )
  .refine((q) => !q.from || !q.to || q.from <= q.to, 'From date must not be after To date')
  .refine(
    (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
    'Minimum price must not be above maximum price',
  );

module.exports = { searchSchema };
