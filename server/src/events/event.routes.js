const { Router } = require('express');
const { validate } = require('../shared/validate');
const { parseId } = require('../shared/parseId');
const { createEventSchema, updateEventSchema, addSeatsSchema } = require('./event.schemas');
const { searchSchema } = require('./search.schema');
const { bookSchema, idempotencyKeySchema } = require('../bookings/booking.schemas');

/** HTTP layer for /api/events. Every route needs a logged-in user. */
function createEventRouter({
  eventService,
  bookingService,
  authenticate,
  requireAdmin,
  forbidAdmin,
}) {
  const router = Router();
  router.use(authenticate);

  router.get('/', async (req, res) => {
    res.json({ events: await eventService.search() });
  });

  router.get('/history', requireAdmin, async (req, res) => {
    res.json({ events: await eventService.history() });
  });

  router.get('/search', async (req, res) => {
    res.json({ events: await eventService.search(validate(searchSchema, req.query)) });
  });

  router.get('/:id/seats', async (req, res) => {
    res.json({ tiers: await eventService.seatLayout(parseId(req.params.id, 'Event')) });
  });

  router.get('/:id/tickets', requireAdmin, async (req, res) => {
    res.json({ tickets: await bookingService.listTickets(parseId(req.params.id, 'Event')) });
  });

  router.post('/', requireAdmin, async (req, res) => {
    const event = await eventService.create(validate(createEventSchema, req.body));
    res.status(201).json({ event });
  });

  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'Event');
    res.json({ event: await eventService.addSeats(id, validate(addSeatsSchema, req.body)) });
  });

  router.post('/:id/book', forbidAdmin, async (req, res) => {
    const eventId = parseId(req.params.id, 'Event');
    const selection = validate(bookSchema, req.body);
    const idempotencyKey = validate(idempotencyKeySchema, req.get('Idempotency-Key') || '');
    const { booking, replayed } = await bookingService.book({
      userId: req.user.id,
      eventId,
      ...selection,
      idempotencyKey: idempotencyKey || undefined,
    });
    res.status(replayed ? 200 : 201).json({ booking });
  });

  router.put('/:id', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'Event');
    res.json({ event: await eventService.update(id, validate(updateEventSchema, req.body)) });
  });

  router.delete('/:id', requireAdmin, async (req, res) => {
    await eventService.remove(parseId(req.params.id, 'Event'));
    res.status(204).end();
  });

  return router;
}

module.exports = { createEventRouter };
