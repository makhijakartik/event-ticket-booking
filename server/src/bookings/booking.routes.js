const { Router } = require('express');
const { parseId } = require('../shared/parseId');

/** HTTP layer for /api/bookings. */
function createBookingRouter({ bookingService, holdService, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get('/me', async (req, res) => {
    res.json({ bookings: await bookingService.listForUser(req.user.id) });
  });

  router.post('/:id/cancel', async (req, res) => {
    const bookingId = parseId(req.params.id, 'Booking');
    res.json({ booking: await bookingService.cancel({ userId: req.user.id, bookingId }) });
  });

  router.post('/:id/pay', async (req, res) => {
    const bookingId = parseId(req.params.id, 'Booking');
    res.json({ booking: await holdService.pay({ userId: req.user.id, bookingId }) });
  });

  router.post('/:id/release', async (req, res) => {
    const bookingId = parseId(req.params.id, 'Booking');
    await holdService.release({ userId: req.user.id, bookingId });
    res.status(204).end();
  });

  return router;
}

module.exports = { createBookingRouter };
