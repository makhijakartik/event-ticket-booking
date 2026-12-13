import { vi } from 'vitest';

/**
 * Replaces fetch with canned answers keyed by "METHOD /path".
 * Returns the list of requests made, so tests can check what was sent.
 */
export function fakeApi(routes) {
  const calls = [];
  vi.stubGlobal('fetch', async (path, options = {}) => {
    const method = options.method ?? 'GET';
    calls.push({
      method,
      path,
      headers: options.headers,
      body: options.body && JSON.parse(options.body),
    });
    const route = routes[`${method} ${path}`];
    if (!route) throw new Error(`Unexpected request: ${method} ${path}`);
    const { status = 200, body } = typeof route === 'function' ? route() : route;
    return { ok: status < 400, status, json: async () => body };
  });
  return calls;
}
