const express = require('express');
const { db: defaultDb } = require('./db');
const { createAuthService } = require('./auth/auth.service');
const { createAuthRouter } = require('./auth/auth.routes');
const { errorHandler } = require('./shared/errorHandler');

/**
 * Builds the Express application without starting a server,
 * so tests can call it directly.
 *
 * @param {{ db?: import('@prisma/client').PrismaClient }} [dependencies]
 * @returns {import('express').Express}
 */
function createApp({ db = defaultDb } = {}) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  const authService = createAuthService({ db });
  app.use('/api/auth', createAuthRouter({ authService }));

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
