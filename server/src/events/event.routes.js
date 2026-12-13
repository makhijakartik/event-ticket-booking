const { Router } = require('express');
const { validate } = require('../shared/validate');
const { parseId } = require('../shared/parseId');
const { createEventSchema, updateEventSchema, addSeatsSchema } = require('./event.schemas');
const { searchSchema } = require('./search.schema');
const { parseImage } = require('./image');
const { bookSchema, idempotencyKeySchema } = require('../bookings/booking.schemas');

/** HTTP layer for /api/events. Every route needs a logged-in user. */
function createEventRouter({
  eventService,
  bookingService,
  holdService,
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

  router.put('/:id/image', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'Event');
    res.json({ event: await eventService.setImage(id, parseImage(req.body?.image)) });
  });

  router.delete('/:id/image', requireAdmin, async (req, res) => {
    res.json({ event: await eventService.removeImage(parseId(req.params.id, 'Event')) });
  });

  router.post('/', requireAdmin, async (req, res) => {
    const event = await eventService.create(validate(createEventSchema, req.body));
    res.status(201).json({ event });
  });

  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'Event');
    res.json({ event: await eventService.addSeats(id, validate(addSeatsSchema, req.body)) });
  });

  /** What "book" and "hold" are asked for is read the same way. */
  function bookingRequest(req) {
    const eventId = parseId(req.params.id, 'Event');
    const selection = validate(bookSchema, req.body);
    const key = validate(idempotencyKeySchema, req.get('Idempotency-Key') || '');
    return { userId: req.user.id, eventId, ...selection, idempotencyKey: key || undefined };
  }

  router.post('/:id/book', forbidAdmin, async (req, res) => {
    const { booking, replayed } = await bookingService.book(bookingRequest(req));
    res.status(replayed ? 200 : 201).json({ booking });
  });

  router.post('/:id/hold', forbidAdmin, async (req, res) => {
    const { hold, replayed } = await holdService.hold(bookingRequest(req));
    res.status(replayed ? 200 : 201).json({ hold });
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
