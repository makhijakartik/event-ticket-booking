const request = require('supertest');
const { createApp } = require('../src/app');

describe('GET /api/health', () => {
  it('reports that the API is running', async () => {
    const response = await request(createApp()).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});
