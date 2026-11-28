const test = require('node:test');
const assert = require('node:assert/strict');
const { googleBrowserSignIn } = require('../src/legacy/google-sign-in/google-sign-in');
const { createCloudAccount } = require('../src/desktop/cloud/cloud-account');

const config = { apiKey: 'fixture-key', projectId: 'fixture-project', authDomain: 'fixture-project.firebaseapp.com' };

test('browser sign-in serves the Firebase page and only accepts its one-time same-origin callback', async () => {
  let callback;
  const result = await googleBrowserSignIn(config, async url => {
    const page = await fetch(url);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Continue with Google/);
    assert.equal(page.headers.get('cache-control'), 'no-store');
    const script = await (await fetch(url + 'config.js')).text();
    const values = {};
    for (const match of script.matchAll(/export const (\w+)=(.*?);/g)) values[match[1]] = JSON.parse(match[2]);
    callback = values.callbackUrl;
    const origin = new URL(url).origin;
    const post = (originValue, state, body) => fetch(callback, { method: 'POST',
      headers: { Origin: originValue, 'X-Wayfarer-State': state, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await post('https://other.example', values.state, { idToken: 'fixture-token-for-test' })).status, 403);
    assert.equal((await post(origin, 'wrong-state', { idToken: 'fixture-token-for-test' })).status, 403);
    assert.equal((await post(origin, values.state, { idToken: 'short' })).status, 400);
    assert.equal((await post(origin, values.state, { idToken: 'fixture-token-for-test' })).status, 200);
  }, { timeoutMs: 3000 });
  assert.equal(result.idToken, 'fixture-token-for-test');
  assert.match(result.requestUri, /^http:\/\/localhost:\d+\/sign-in\//);
  await assert.rejects(fetch(callback));
});

test('browser authorization cancellation and timeout reject cleanly', async () => {
  const abort = new AbortController();
  await assert.rejects(googleBrowserSignIn(config, async () => abort.abort(), { signal: abort.signal }), /canceled/);
  await assert.rejects(googleBrowserSignIn(config, async () => {}, { timeoutMs: 25 }), /timed out/);
});

test('Firebase Google exchange preserves the account restriction and keeps tokens private', async () => {
  const authorize = async () => ({ idToken: 'google-fixture', requestUri: 'http://localhost:1234/sign-in/fixture/' });
  const account = createCloudAccount(config, 'existing-user', async (url, options) => {
    assert.match(url, /accounts:signInWithIdp/);
    const body = JSON.parse(options.body);
    assert.equal(new URLSearchParams(body.postBody).get('providerId'), 'google.com');
    return { ok: true, json: async () => ({ localId: 'existing-user', email: 'fixture@example.com', idToken: 'firebase-fixture', expiresIn: '3600' }) };
  });
  assert.deepEqual(await account.signInGoogle(authorize), { user: { uid: 'existing-user', email: 'fixture@example.com' } });
  assert.deepEqual(account.signOut(), { user: null });
  const other = createCloudAccount(config, 'allowed-user', async () => ({ ok: true,
    json: async () => ({ localId: 'different-user', idToken: 'fixture', expiresIn: '3600' }) }));
  await assert.rejects(other.signInGoogle(authorize), /configured Firebase test user/);
  assert.deepEqual(other.status(), { user: null });
});

test('sign-out during browser authorization cancels the Firebase exchange', async () => {
  const account = createCloudAccount(config, 'test-user');
  const pending = account.signInGoogle(signal => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(Error('Sign-in canceled.')), { once: true });
  }));
  account.signOut();
  await assert.rejects(pending, /canceled/);
  assert.deepEqual(account.status(), { user: null });
});
