const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb } = require('./helpers/fixtures');

const app = createApp();
const validUser = { name: 'Asha', email: 'asha@example.com', password: 'secret-pass-1' };
const register = (body) => request(app).post('/api/auth/register').send(body);

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe('POST /api/auth/register', () => {
  it('creates a user and never returns the password', async () => {
    const response = await register(validUser);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: expect.any(Number),
      name: 'Asha',
      email: 'asha@example.com',
      role: 'USER',
    });
  });

  it('stores a hash, not the password', async () => {
    await register(validUser);

    const stored = await db.user.findUnique({ where: { email: validUser.email } });
    expect(stored.passwordHash).not.toBe(validUser.password);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('ignores a role sent by the client', async () => {
    const response = await register({ ...validUser, role: 'ADMIN' });

    expect(response.body.user.role).toBe('USER');
  });

  it('rejects an email that is already registered, ignoring case', async () => {
    await register(validUser);

    const response = await register({ ...validUser, email: 'ASHA@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Email is already registered');
  });

  it.each([
    ['a missing name', { name: '' }],
    ['an invalid email', { email: 'not-an-email' }],
    ['a short password', { password: 'short' }],
    ['a password bcrypt would truncate', { password: 'é'.repeat(37) }],
  ])('rejects %s', async (_label, override) => {
    const response = await register({ ...validUser, ...override });

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual(expect.any(String));
    expect(await db.user.count()).toBe(0);
  });

  it('rejects malformed JSON with a clear error', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name":');

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Request body is not valid JSON');
  });
});
