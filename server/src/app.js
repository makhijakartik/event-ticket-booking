const path = require('path');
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
const { parseId } = require('./shared/parseId');

/**
 * Builds the Express application without starting a server,
 * so tests can call it directly.
 *
 * @param {{ db?: import('@prisma/client').PrismaClient, jwtSecret?: string, now?: () => Date, clientDir?: string }} [dependencies]
 *   "clientDir" is the built web app; when given, it is served from the same address.
 * @returns {import('express').Express}
 */
function createApp({
  db = defaultDb,
  jwtSecret = process.env.JWT_SECRET,
  now = () => new Date(),
  clientDir,
} = {}) {
  if (!jwtSecret) throw new Error('JWT_SECRET is not set');

  const app = express();
  // Photos need a larger limit than other requests.
  app.put('/api/events/:id/image', express.json({ limit: '2mb' }));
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
  // Public, because an <img> tag cannot send a login token. Pictures are not secret.
  app.get('/api/events/:id/image', async (req, res) => {
    const image = await eventService.getImage(parseId(req.params.id, 'Event'));
    res.set({
      'Content-Type': image.mimeType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    res.send(Buffer.from(image.data));
  });
  app.use('/api/events', createEventRouter({ eventService, bookingService, holdService, ...guards }));
  app.use('/api/bookings', createBookingRouter({ bookingService, holdService, ...guards }));

  if (clientDir) {
    app.use(express.static(clientDir));
    // Any other page address belongs to the web app's own router.
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.sendFile(path.resolve(clientDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
