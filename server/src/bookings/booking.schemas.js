const { z } = require('zod');

const MESSAGE = 'Tickets must be a whole number of at least 1';

const bookSchema = z.object({
  tickets: z.number({ error: MESSAGE }).int(MESSAGE).min(1, MESSAGE),
});

const idempotencyKeySchema = z.string().max(64, 'Idempotency-Key is too long').optional();

module.exports = { bookSchema, idempotencyKeySchema };
