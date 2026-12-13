const jwt = require('jsonwebtoken');
const { AppError } = require('../shared/errors');

/** Guards for protected routes. */
function createAuthMiddleware({ jwtSecret }) {
  /** Requires a valid "Authorization: Bearer <token>" header and sets req.user. */
  function authenticate(req, res, next) {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Please log in');

    try {
      // Pinning the algorithm rejects unsigned or re-signed tokens.
      const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      req.user = { id: Number(payload.sub), role: payload.role };
    } catch {
      throw new AppError(401, 'Your session is invalid or has expired');
    }
    next();
  }

  /** Must run after authenticate. */
  function requireAdmin(req, res, next) {
    if (req.user.role !== 'ADMIN') throw new AppError(403, 'Admin access required');
    next();
  }

  /** Booking is for customers only. Must run after authenticate. */
  function forbidAdmin(req, res, next) {
    if (req.user.role === 'ADMIN') {
      throw new AppError(403, 'Admins manage events and cannot book tickets');
    }
    next();
  }

  return { authenticate, requireAdmin, forbidAdmin };
}

module.exports = { createAuthMiddleware };
