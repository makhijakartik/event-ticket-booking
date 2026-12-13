const { validate } = require('../shared/validate');
const { registerSchema } = require('./auth.schemas');
const { hashPassword } = require('./password');

/**
 * Creates the admin account, or resets it if the email already exists.
 * This is the only way to get the ADMIN role: the API never grants it.
 */
async function ensureAdmin(db, input) {
  const { name, email, password } = validate(registerSchema, input);
  const data = { name, passwordHash: await hashPassword(password), role: 'ADMIN' };
  return db.user.upsert({ where: { email }, update: data, create: { email, ...data } });
}

module.exports = { ensureAdmin };
