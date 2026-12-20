const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('parallel 401 responses rotate a refresh token once and retry with the new access token', async () => {
  const originalFetch = global.fetch;
  global.window = { SMART_PHARMACY_CONFIG: { apiBaseUrl: '' } };
  const storage = new Map();
  global.sessionStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) };
  const source = fs.readFileSync(require.resolve('../../docs/api-client.js'), 'utf8');
  const client = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  client.saveSession({ user: { role: 'CUSTOMER' }, accessToken: 'old', refreshToken: 'refresh-old' });
  let rotations = 0, retries = 0;
  global.fetch = async (url, options) => {
    if (url.endsWith('/refresh')) {
      rotations++;
      await new Promise(resolve => setImmediate(resolve));
      return Response.json({ data: { accessToken: 'new', refreshToken: 'refresh-new' } });
    }
    if (options.headers.Authorization === 'Bearer old') return Response.json({ message: 'expired' }, { status: 401 });
    assert.equal(options.headers.Authorization, 'Bearer new'); retries++;
    return Response.json({ ok: true });
  };
  try {
    await Promise.all([client.apiRequest('/api/orders'), client.apiRequest('/api/notifications')]);
    assert.equal(rotations, 1); assert.equal(retries, 2);
    assert.equal(client.getSession().refreshToken, 'refresh-new');
    assert.equal(client.getSession().user.role, 'CUSTOMER');
  } finally { global.fetch = originalFetch; delete global.window; delete global.sessionStorage; }
});

test('missing configuration and offline servers never create a local account', async () => {
  const originalFetch = global.fetch;
  const source = fs.readFileSync(require.resolve('../../docs/api-client.js'), 'utf8');
  let calls = 0;
  global.sessionStorage = { getItem: () => null, setItem: () => assert.fail('unexpected session') };
  global.fetch = async () => { calls++; throw new TypeError('offline'); };
  try {
    for (const apiBaseUrl of [null, '']) {
      global.window = { SMART_PHARMACY_CONFIG: { apiBaseUrl } };
      const client = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}#offline-${apiBaseUrl}`);
      await assert.rejects(client.signIn('user@example.org', 'test-only', { register: true, role: 'CUSTOMER' }),
        apiBaseUrl === null ? /Chưa kết nối máy chủ/ : /Không kết nối được máy chủ/);
      assert.equal(calls, apiBaseUrl === null ? 0 : 1);
    }
  } finally {
    global.fetch = originalFetch;
    delete global.window;
    delete global.sessionStorage;
  }
});

test('static reverse proxy checks health before login and retries after recovery', async () => {
  const originalFetch = global.fetch;
  const source = fs.readFileSync(require.resolve('../../docs/api-client.js'), 'utf8');
  global.window = { location: new URL('https://pharmacy.example'), SMART_PHARMACY_CONFIG: { apiBaseUrl: null } };
  global.sessionStorage = { getItem: () => null };
  const requests = [];
  global.fetch = async (url, options) => {
    requests.push(url);
    if (url === '/api/health') {
      assert.equal(options.credentials, 'omit');
      assert.equal(options.body, undefined);
      return requests.length === 1 ? new Response('offline', { status: 503 })
        : Response.json({ success: true, status: 'ready' });
    }
    return Response.json({ data: { mfaEnrollmentRequired: true } });
  };
  try {
    const client = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}#proxy`);
    const login = () => client.signIn('user@example.org', 'test-only');
    await assert.rejects(login(), /chưa sẵn sàng/);
    assert.deepEqual(requests, ['/api/health']);
    await login();
    assert.deepEqual(requests, ['/api/health', '/api/health', '/api/v1/auth/login']);
  } finally {
    global.fetch = originalFetch;
    delete global.window;
    delete global.sessionStorage;
  }
});
