require('dotenv').config();
const { db } = require('../src/db');
const { ensureAdmin } = require('../src/auth/ensureAdmin');

const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;

ensureAdmin(db, { name: 'Admin', email, password })
  .then((admin) => console.log(`Admin ready: ${admin.email}`))
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
