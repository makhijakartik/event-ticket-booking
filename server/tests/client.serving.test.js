const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createApp } = require('../src/app');

let clientDir;

beforeAll(() => {
  clientDir = fs.mkdtempSync(path.join(os.tmpdir(), 'client-'));
  fs.writeFileSync(path.join(clientDir, 'index.html'), '<h1>web app</h1>');
  fs.writeFileSync(path.join(clientDir, 'app.js'), 'console.log(1)');
});

const get = (url) => request(createApp({ clientDir })).get(url);

describe('serving the built web app', () => {
  it('serves its files', async () => {
    const response = await get('/app.js');

    expect(response.status).toBe(200);
    expect(response.text).toBe('console.log(1)');
  });

  it.each(['/', '/bookings', '/login'])('serves the page at %s, so reloading works', async (url) => {
    const response = await get(url);

    expect(response.status).toBe(200);
    expect(response.text).toContain('web app');
  });

  it('does not answer unknown API addresses with the page', async () => {
    const response = await get('/api/nothing');

    expect(response.status).toBe(404);
    expect(response.text).not.toContain('web app');
  });
});
