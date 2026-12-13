require('dotenv').config();
const { db } = require('../src/db');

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
  console.log(`${EVENTS.length} sample events ready`);
}

main().finally(() => db.$disconnect());
