const express = require('express');
const { listen } = require('../src/listen');

describe('listen', () => {
  it('rejects when the port is already in use', async () => {
    const first = await listen(express(), 0);

    await expect(listen(express(), first.address().port)).rejects.toMatchObject({
      code: 'EADDRINUSE',
    });

    first.close();
  });
});
