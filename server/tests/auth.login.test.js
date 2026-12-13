const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb } = require('./helpers/fixtures');

const app = createApp();
const account = { name: 'Asha', email: 'asha@example.com', password: 'secret-pass-1' };
const login = (body) => request(app).post('/api/auth/login').send(body);

beforeEach(async () => {
  await resetDb();
  await request(app).post('/api/auth/register').send(account);
});
afterAll(() => db.$disconnect());

describe('POST /api/auth/login', () => {
  it('returns a signed token that identifies the user and role', async () => {
    const response = await login({ email: account.email, password: account.password });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ email: account.email, role: 'USER' });
    const payload = jwt.verify(response.body.token, process.env.JWT_SECRET);
    expect(payload.sub).toBe(String(response.body.user.id));
    expect(payload.role).toBe('USER');
    expect(payload.exp).toBeGreaterThan(payload.iat);
  });

  it('accepts the email in any letter case', async () => {
    const response = await login({ email: 'Asha@Example.com', password: account.password });

    expect(response.status).toBe(200);
  });

  it.each([
    ['a wrong password', { email: account.email, password: 'wrong-pass-1' }],
    ['an unknown email', { email: 'nobody@example.com', password: account.password }],
  ])('gives the same answer for %s', async (_label, body) => {
    const response = await login(body);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'Email or password is incorrect' });
  });

  it('rejects a request without a password', async () => {
    const response = await login({ email: account.email });

    expect(response.status).toBe(400);
  });
});
