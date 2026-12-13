const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { AppError } = require('../shared/errors');
const { hashPassword, HASH_ROUNDS } = require('./password');

const TOKEN_LIFETIME = '8h';
// Compared against when the email is unknown, so both failures take similar time.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', HASH_ROUNDS);

/** The fields of a user that are safe to send to a client. */
const toPublicUser = ({ id, name, email, role }) => ({ id, name, email, role });

/**
 * Account rules, independent of HTTP.
 *
 * @param {{ db: import('@prisma/client').PrismaClient, jwtSecret: string }} dependencies
 */
function createAuthService({ db, jwtSecret }) {
  return {
    async register({ name, email, password }) {
      const passwordHash = await hashPassword(password);
      try {
        const user = await db.user.create({ data: { name, email, passwordHash } });
        return toPublicUser(user);
      } catch (error) {
        // P2002: unique constraint. Relying on it avoids a check-then-insert race.
        if (error.code === 'P2002') throw new AppError(409, 'Email is already registered');
        throw error;
      }
    },

    async login({ email, password }) {
      const user = await db.user.findUnique({ where: { email } });
      const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !matches) throw new AppError(401, 'Email or password is incorrect');

      const token = jwt.sign({ role: user.role }, jwtSecret, {
        subject: String(user.id),
        expiresIn: TOKEN_LIFETIME,
      });
      return { token, user: toPublicUser(user) };
    },
  };
}

module.exports = { createAuthService };
