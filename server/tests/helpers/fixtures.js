const jwt = require('jsonwebtoken');
const { db } = require('../../src/db');

/** Empties every table, children first because of foreign keys. */
async function resetDb() {
  await db.booking.deleteMany();
  await db.event.deleteMany();
  await db.user.deleteMany();
}

let sequence = 0;

/** Creates a user directly (no password hashing) and a matching token. */
async function createUser(role = 'USER') {
  sequence += 1;
  const user = await db.user.create({
    data: { name: 'Test', email: `user${sequence}@example.com`, passwordHash: 'unused', role },
  });
  const token = jwt.sign({ role }, process.env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: '1h',
  });
  return { user, auth: `Bearer ${token}` };
}

/** One at a time: many parallel inserts can deadlock MySQL and fail the setup. */
async function createUsers(count) {
  const users = [];
  for (let i = 0; i < count; i += 1) users.push(await createUser());
  return users;
}

/** Creates an event that starts in the far future unless overridden. */
function createEvent(overrides = {}) {
  sequence += 1;
  return db.event.create({
    data: {
      code: `EV${sequence}`,
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      startsAt: new Date('2030-06-01T18:00:00Z'),
      pricePaise: 50000,
      seatsAvailable: 100,
      ...overrides,
    },
  });
}

module.exports = { resetDb, createUser, createUsers, createEvent };
