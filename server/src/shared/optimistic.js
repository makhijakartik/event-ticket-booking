const { AppError } = require('./errors');

/** Thrown when a row changed between reading it and writing it. */
class VersionConflict extends Error {}

const MAX_ATTEMPTS = 100;

// The database aborted the transaction (write conflict or deadlock). Raw queries
// report MySQL's own deadlock number instead of Prisma's P2034.
const isDeadlock = (error) =>
  error.code === 'P2034' || (error.code === 'P2010' && String(error.meta?.code) === '1213');

const isRetryable = (error) => error instanceof VersionConflict || isDeadlock(error);

// A short random pause spreads out requests that collided.
const pause = () => new Promise((resolve) => setTimeout(resolve, Math.random() * 20));

/**
 * Runs an optimistic read-check-write again until it wins.
 * Every conflict means another request succeeded, so progress is always made.
 */
async function retryOnConflict(attempt) {
  for (let tries = 1; tries <= MAX_ATTEMPTS; tries += 1) {
    try {
      return await attempt();
    } catch (error) {
      if (!isRetryable(error)) throw error;
      await pause();
    }
  }
  throw new AppError(503, 'This event is very busy, please try again');
}

module.exports = { retryOnConflict, VersionConflict };
