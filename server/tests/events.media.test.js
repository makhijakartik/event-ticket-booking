const request = require('supertest');
const { createApp } = require('../src/app');
const { db } = require('../src/db');
const { resetDb, createUser, createEvent } = require('./helpers/fixtures');
const { tiered } = require('./helpers/seatingEvents');

const app = createApp();
let admin;
let user;

beforeEach(async () => {
  await resetDb();
  admin = await createUser('ADMIN');
  user = await createUser();
});
afterAll(() => db.$disconnect());

const call = (method, path, who, body) =>
  request(app)[method](`/api/events${path}`).set('Authorization', who.auth).send(body);
/** A data URL that starts with the real signature of the given type. */
const dataUrl = (type, size = 32) => {
  const signatures = {
    'image/png': [0x89, 0x50, 0x4e, 0x47],
    'image/jpeg': [0xff, 0xd8, 0xff],
    'image/webp': [...Buffer.from('RIFF....WEBP')],
  };
  const bytes = Buffer.alloc(size);
  Buffer.from(signatures[type]).copy(bytes);
  return `data:${type};base64,${bytes.toString('base64')}`;
};
const upload = (id, image, who = admin) => call('put', `/${id}/image`, who, { image });

describe('event descriptions', () => {
  it('saves a description and shows it to users', async () => {
    await call('post', '', admin, tiered({ description: '  Doors open at 6.  ' }));

    const [event] = (await call('get', '', user)).body.events;

    expect(event.description).toBe('Doors open at 6.');
  });

  it('can be changed and removed', async () => {
    const { id } = await createEvent();

    const changed = await call('put', `/${id}`, admin, { description: 'New text' });
    const removed = await call('put', `/${id}`, admin, { description: '' });

    expect(changed.body.event.description).toBe('New text');
    expect(removed.body.event).not.toHaveProperty('description');
  });

  it('rejects a description that is too long', async () => {
    const response = await call('post', '', admin, tiered({ description: 'x'.repeat(2001) }));

    expect(response.status).toBe(400);
  });
});

describe('event images', () => {
  it.each(['image/png', 'image/jpeg', 'image/webp'])('stores and serves a %s', async (type) => {
    const { id } = await createEvent();

    const response = await upload(id, dataUrl(type));
    const { imageUrl } = response.body.event;
    const served = await request(app).get(imageUrl);

    expect(response.status).toBe(200);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe(type);
    expect(served.headers['x-content-type-options']).toBe('nosniff');
  });

  it('accepts a photo larger than the usual request limit', async () => {
    const { id } = await createEvent();

    expect((await upload(id, dataUrl('image/jpeg', 500000))).status).toBe(200);
  });

  it.each([
    ['text', 'hello'],
    ['an SVG, which can carry scripts', 'data:image/svg+xml;base64,PHN2Zy8+'],
    ['content that is not what it claims', `data:image/png;base64,${Buffer.from('<html>').toString('base64')}`],
  ])('rejects %s', async (_label, image) => {
    const { id } = await createEvent();

    expect((await upload(id, image)).status).toBe(400);
    expect(await db.eventImage.count()).toBe(0);
  });

  it('rejects an image over 1 MB', async () => {
    const { id } = await createEvent();

    const response = await upload(id, dataUrl('image/png', 1100000));

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Image must be smaller than 1 MB');
  });

  it('can be removed, and goes when the event is deleted', async () => {
    const first = await createEvent();
    const second = await createEvent();
    await upload(first.id, dataUrl('image/png'));
    await upload(second.id, dataUrl('image/png'));

    const removed = await call('delete', `/${first.id}/image`, admin);
    await call('delete', `/${second.id}`, admin);

    expect(removed.body.event).not.toHaveProperty('imageUrl');
    expect(await db.eventImage.count()).toBe(0);
    expect((await request(app).get(`/api/events/${first.id}/image`)).status).toBe(404);
  });

  it('can only be changed by an admin, for an event that exists', async () => {
    const { id } = await createEvent();

    expect((await upload(id, dataUrl('image/png'), user)).status).toBe(403);
    expect((await upload(999999, dataUrl('image/png'))).status).toBe(404);
  });
});
