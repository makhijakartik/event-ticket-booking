const { Router } = require('express');
const { validate } = require('../shared/validate');
const { parseId } = require('../shared/parseId');
const { createEventSchema, updateEventSchema, addSeatsSchema } = require('./event.schemas');
const { searchSchema } = require('./search.schema');

/** HTTP layer for /api/events. Every route needs a logged-in user. */
function createEventRouter({ eventService, authenticate, requireAdmin }) {
  const router = Router();
  router.use(authenticate);

  router.get('/', async (req, res) => {
    res.json({ events: await eventService.search() });
  });

  router.get('/search', async (req, res) => {
    res.json({ events: await eventService.search(validate(searchSchema, req.query)) });
  });

  router.post('/', requireAdmin, async (req, res) => {
    const event = await eventService.create(validate(createEventSchema, req.body));
    res.status(201).json({ event });
  });

  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'Event');
    const { seats } = validate(addSeatsSchema, req.body);
    res.json({ event: await eventService.addSeats(id, seats) });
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
