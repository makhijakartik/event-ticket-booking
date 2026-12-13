const { PrismaClient } = require('@prisma/client');

/** One shared database client for the whole application. */
const db = new PrismaClient();

module.exports = { db };
