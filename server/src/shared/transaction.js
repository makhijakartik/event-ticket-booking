/** Allows requests to queue for a database connection during a rush. */
const TRANSACTION_OPTIONS = { maxWait: 10000, timeout: 10000 };

module.exports = { TRANSACTION_OPTIONS };
