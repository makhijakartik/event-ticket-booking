const bcrypt = require('bcryptjs');
const { AppError } = require('../shared/errors');

const HASH_ROUNDS = 10;

/** The fields of a user that are safe to send to a client. */
const toPublicUser = ({ id, name, email, role }) => ({ id, name, email, role });

/**
 * Account rules, independent of HTTP.
 *
 * @param {{ db: import('@prisma/client').PrismaClient }} dependencies
 */
function createAuthService({ db }) {
  return {
    async register({ name, email, password }) {
      const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);
      try {
        const user = await db.user.create({ data: { name, email, passwordHash } });
        return toPublicUser(user);
      } catch (error) {
        // P2002: unique constraint. Relying on it avoids a check-then-insert race.
        if (error.code === 'P2002') throw new AppError(409, 'Email is already registered');
        throw error;
      }
    },
  };
}

module.exports = { createAuthService };
