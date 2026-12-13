require('dotenv').config({ quiet: true });

/**
 * Points the process at a separate "<database>_test" schema,
 * so tests can wipe tables without touching development data.
 */
const url = new URL(process.env.DATABASE_URL);
if (!url.pathname.endsWith('_test')) url.pathname += '_test';
process.env.DATABASE_URL = url.toString();
process.env.JWT_SECRET = 'test-only-secret';
