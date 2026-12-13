const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');

const NOW = new Date('2030-01-01T00:00:00Z');
const app = createApp({ now: () => NOW });
let user;

beforeAll(async () => {
  await resetDb();
  user = await createUser();
  await createEvent({ name: 'Old Show', startsAt: new Date('2029-12-31T23:00:00Z') });
  await createEvent({ name: 'Rock Night', venue: 'City Arena', category: 'concert', pricePaise: 50000, startsAt: new Date('2030-03-10T18:00:00Z') });
  await createEvent({ name: 'Cup Final', venue: 'National Stadium', category: 'sports', pricePaise: 150000, startsAt: new Date('2030-02-05T18:00:00Z') });
  await createEvent({ name: 'Dev Summit', venue: 'City Hall', category: 'conference', pricePaise: 0, startsAt: new Date('2030-05-20T09:00:00Z') });
});
afterAll(() => db.$disconnect());

const get = (path) => request(app).get(path).set('Authorization', user.auth);
const names = (response) => response.body.events.map((event) => event.name);

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    const response = await get('/api/events');

    expect(response.status).toBe(200);
    expect(names(response)).toEqual(['Cup Final', 'Rock Night', 'Dev Summit']);
  });

  it('requires login', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
  });
});

describe('GET /api/events/search', () => {
  it.each([
    ['part of a name, any case', 'name=rock', ['Rock Night']],
    ['part of a venue', 'venue=city', ['Rock Night', 'Dev Summit']],
    ['a category', 'category=sports', ['Cup Final']],
    ['a date range with whole end day', 'from=2030-02-05&to=2030-03-10', ['Cup Final', 'Rock Night']],
    ['a price range, ends included', 'minPrice=0&maxPrice=500', ['Rock Night', 'Dev Summit']],
    ['several filters together', 'venue=city&maxPrice=100', ['Dev Summit']],
    ['no filters', '', ['Cup Final', 'Rock Night', 'Dev Summit']],
    ['empty values from a form', 'name=&category=&minPrice=', ['Cup Final', 'Rock Night', 'Dev Summit']],
    ['a past date range', 'to=2029-12-31', []],
  ])('filters by %s', async (_label, query, expected) => {
    const response = await get(`/api/events/search?${query}`);

    expect(response.status).toBe(200);
    expect(names(response)).toEqual(expected);
  });

  it.each([
    'category=circus',
    'minPrice=abc',
    'minPrice=10&maxPrice=5',
    'from=tomorrow',
    'from=2030-03-01&to=2030-02-01',
    'name=a&name=b',
  ])('rejects "%s"', async (query) => {
    const response = await get(`/api/events/search?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual(expect.any(String));
  });
});
