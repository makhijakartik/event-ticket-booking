require('dotenv').config();
const { db } = require('../src/db');
const { seatRows } = require('../src/events/seats');

/** [code, name, venue, category, days from today, price in rupees, seats] */
const EVENTS = [
  ['ROCK-01', 'Rock Night', 'City Arena', 'concert', 12, 500, 100],
  ['CRIC-07', 'T20 Cup Final', 'National Stadium', 'sports', 25, 1500, 8],
  ['DEV-26', 'Developer Summit', 'Convention Centre', 'conference', 40, 0, 250],
  ['PLAY-03', 'The Last Monsoon', 'Prithvi Hall', 'theatre', 9, 350, 0],
  ['JAZZ-02', 'Jazz by the Lake', 'Lakeside Lawns', 'concert', 55, 799, 60],
];

const inDays = (days) => {
  const date = new Date(Date.now() + days * 86400000);
  date.setHours(19, 0, 0, 0);
  return date;
};

/** One event of each of the other seating types. */
const SEATED = [
  {
    code: 'IPL-10', name: 'League Derby', venue: 'Wankhede Stadium', category: 'sports', days: 18,
    seatingType: 'TIERED',
    tiers: [
      { name: 'Pavilion', price: 3000, seats: 50 },
      { name: 'North Stand', price: 1200, seats: 200 },
    ],
  },
  {
    code: 'DRAMA-5', name: 'An Evening of Plays', venue: 'Royal Theatre', category: 'theatre', days: 15,
    seatingType: 'SEATMAP',
    tiers: [
      { name: 'Premium', price: 900, rows: 2, seatsPerRow: 10 },
      { name: 'Standard', price: 450, rows: 4, seatsPerRow: 12 },
    ],
  },
];

async function addSeated({ code, days, seatingType, tiers, ...details }) {
  const records = tiers.map(({ name, price, rows, seatsPerRow, seats }) => ({
    name,
    pricePaise: price * 100,
    seatsAvailable: seats ?? rows * seatsPerRow,
    ...(rows && { seats: { createMany: { data: seatRows(1, rows, seatsPerRow) } } }),
  }));
  await db.event.upsert({
    where: { code },
    update: {},
    create: {
      ...details,
      code,
      seatingType,
      startsAt: inDays(days),
      pricePaise: Math.min(...records.map((tier) => tier.pricePaise)),
      seatsAvailable: records.reduce((total, tier) => total + tier.seatsAvailable, 0),
      tiers: { create: records },
    },
  });
}

/** Adds sample events; existing ones are left as they are. */
async function main() {
  for (const [code, name, venue, category, days, price, seats] of EVENTS) {
    await db.event.upsert({
      where: { code },
      update: {},
      create: {
        code,
        name,
        venue,
        category,
        startsAt: inDays(days),
        pricePaise: price * 100,
        seatsAvailable: seats,
      },
    });
  }
  for (const event of SEATED) await addSeated(event);
  console.log(`${EVENTS.length + SEATED.length} sample events ready`);
}

// Hosted installs run this on every start, but only seed when asked to.
const skip = process.argv.includes('--if-enabled') && process.env.SEED_DEMO !== 'true';

(skip ? Promise.resolve() : main()).finally(() => db.$disconnect());
