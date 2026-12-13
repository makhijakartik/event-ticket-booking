const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb } = require('./helpers/fixtures');
const { ensureAdmin } = require('../src/auth/ensureAdmin');

const app = createApp();
const admin = { name: 'Admin', email: 'admin@example.com', password: 'admin-pass-1' };
const login = () =>
  request(app).post('/api/auth/login').send({ email: admin.email, password: admin.password });

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe('ensureAdmin', () => {
  it('creates an admin who can log in', async () => {
    await ensureAdmin(db, admin);

    expect((await login()).body.user.role).toBe('ADMIN');
  });

  it('can run again without creating a duplicate', async () => {
    await ensureAdmin(db, admin);
    await ensureAdmin(db, admin);

    expect(await db.user.count()).toBe(1);
  });

  it('refuses a weak password', async () => {
    await expect(ensureAdmin(db, { ...admin, password: 'short' })).rejects.toThrow(
      'Password must be at least 8 characters',
    );
  });
});
