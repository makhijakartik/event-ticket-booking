const { Router } = require('express');
const { validate } = require('../shared/validate');
const { parseId } = require('../shared/parseId');
const { createEventSchema, updateEventSchema } = require('./event.schemas');

/** HTTP layer for /api/events. Every route needs a logged-in user. */
function createEventRouter({ eventService, authenticate, requireAdmin }) {
  const router = Router();
  router.use(authenticate);

  router.post('/', requireAdmin, async (req, res) => {
    const event = await eventService.create(validate(createEventSchema, req.body));
    res.status(201).json({ event });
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
