const { Router } = require('express');
const { validate } = require('../shared/validate');
const { registerSchema, loginSchema } = require('./auth.schemas');

/** HTTP layer for /api/auth: validate, call the service, shape the response. */
function createAuthRouter({ authService }) {
  const router = Router();

  router.post('/register', async (req, res) => {
    const user = await authService.register(validate(registerSchema, req.body));
    res.status(201).json({ user });
  });

  router.post('/login', async (req, res) => {
    res.json(await authService.login(validate(loginSchema, req.body)));
  });

  return router;
}

module.exports = { createAuthRouter };
