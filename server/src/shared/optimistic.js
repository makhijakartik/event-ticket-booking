const { AppError } = require('./errors');

/** Thrown when a row changed between reading it and writing it. */
class VersionConflict extends Error {}

const MAX_ATTEMPTS = 100;

// P2034: the database aborted the transaction (write conflict or deadlock).
const isRetryable = (error) => error instanceof VersionConflict || error.code === 'P2034';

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
