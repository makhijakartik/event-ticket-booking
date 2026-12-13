const { Router } = require('express');
const { parseId } = require('../shared/parseId');

/** HTTP layer for /api/bookings. */
function createBookingRouter({ bookingService, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get('/me', async (req, res) => {
    res.json({ bookings: await bookingService.listForUser(req.user.id) });
  });

  router.post('/:id/cancel', async (req, res) => {
    const bookingId = parseId(req.params.id, 'Booking');
    res.json({ booking: await bookingService.cancel({ userId: req.user.id, bookingId }) });
  });

  return router;
}

module.exports = { createBookingRouter };
