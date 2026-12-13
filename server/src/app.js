const express = require('express');
const { db: defaultDb } = require('./db');
const { createAuthService } = require('./auth/auth.service');
const { createAuthRouter } = require('./auth/auth.routes');
const { createAuthMiddleware } = require('./auth/auth.middleware');
const { createEventService } = require('./events/event.service');
const { createEventRouter } = require('./events/event.routes');
const { createBookingService } = require('./bookings/booking.service');
const { createBookingRouter } = require('./bookings/booking.routes');
const { createHoldService } = require('./bookings/hold.service');
const { errorHandler } = require('./shared/errorHandler');

/**
 * Builds the Express application without starting a server,
 * so tests can call it directly.
 *
 * @param {{ db?: import('@prisma/client').PrismaClient, jwtSecret?: string, now?: () => Date }} [dependencies]
 * @returns {import('express').Express}
 */
function createApp({
  db = defaultDb,
  jwtSecret = process.env.JWT_SECRET,
  now = () => new Date(),
} = {}) {
  if (!jwtSecret) throw new Error('JWT_SECRET is not set');

  const app = express();
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  const authService = createAuthService({ db, jwtSecret });
  app.use('/api/auth', createAuthRouter({ authService }));

  const guards = createAuthMiddleware({ jwtSecret });
  const eventService = createEventService({ db, now });
  const bookingService = createBookingService({ db, now });
  const holdService = createHoldService({ db, now, bookingService });
  app.use(['/api/events', '/api/bookings'], async (req, res, next) => {
    await holdService.releaseExpired();
    next();
  });
  app.use('/api/events', createEventRouter({ eventService, bookingService, holdService, ...guards }));
  app.use('/api/bookings', createBookingRouter({ bookingService, holdService, ...guards }));

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
