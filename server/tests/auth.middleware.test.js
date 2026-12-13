const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createAuthMiddleware } = require('../src/auth/auth.middleware');
const { errorHandler } = require('../src/shared/errorHandler');

const SECRET = 'middleware-test-secret';
const { authenticate, requireAdmin } = createAuthMiddleware({ jwtSecret: SECRET });

const app = express();
app.get('/private', authenticate, (req, res) => res.json(req.user));
app.get('/admin', authenticate, requireAdmin, (req, res) => res.json({ ok: true }));
app.use(errorHandler);

const sign = (role, options = {}, secret = SECRET) =>
  jwt.sign({ role }, secret, { subject: '7', expiresIn: '1h', ...options });
const get = (path, token) =>
  request(app).get(path).set('Authorization', token ? `Bearer ${token}` : '');

describe('authenticate', () => {
  it('passes the user id and role to the route', async () => {
    const response = await get('/private', sign('USER'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 7, role: 'USER' });
  });

  it.each([
    ['no token', undefined],
    ['a garbled token', 'not-a-token'],
    ['a token signed with another secret', sign('ADMIN', {}, 'someone-else')],
    ['an expired token', sign('USER', { expiresIn: -10 })],
    ['an unsigned token', jwt.sign({ role: 'ADMIN' }, null, { algorithm: 'none', subject: '7' })],
  ])('rejects %s', async (_label, token) => {
    const response = await get('/private', token);

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual(expect.any(String));
  });
});

describe('requireAdmin', () => {
  it('lets an admin through', async () => {
    expect((await get('/admin', sign('ADMIN'))).status).toBe(200);
  });

  it('forbids an ordinary user', async () => {
    const response = await get('/admin', sign('USER'));

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Admin access required');
  });
});
