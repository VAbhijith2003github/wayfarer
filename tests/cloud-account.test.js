const test = require('node:test');
const assert = require('node:assert/strict');
const { createCloudAccount } = require('../src/desktop/cloud/cloud-account');

const config = { apiKey: 'fixture-key', projectId: 'fixture-project' };
const signedIn = { localId: 'test-user', email: 'test@example.com', idToken: 'fixture-token', expiresIn: '3600' };
const response = data => ({ ok: true, status: 200, json: async () => data });

test('cloud sign-in exposes account identity only and database checks never write', async () => {
  const calls = [];
  const account = createCloudAccount(config, 'test-user', async (url, options) => {
    calls.push({ url, options });
    return calls.length === 1 ? response(signedIn) : { ok: false, status: 404 };
  });
  assert.deepEqual(await account.signIn(' test@example.com ', 'fixture-password'), {
    user: { uid: 'test-user', email: 'test@example.com' }
  });
  assert.deepEqual(await account.checkAccess(), { connected: true });
  assert.match(calls[1].url, /\/users\/test-user$/);
  assert.equal(calls[1].options.method, undefined);
  assert.equal(calls[1].options.body, undefined);
  assert.deepEqual(account.signOut(), { user: null });
  await assert.rejects(account.checkAccess(), /Sign in/);
});

test('cloud test preview rejects other valid Firebase accounts', async () => {
  const account = createCloudAccount(config, 'test-user', async () => response({ ...signedIn, localId: 'other-user' }));
  await assert.rejects(account.signIn('other@example.com', 'fixture-password'), /restricted/);
  assert.deepEqual(account.status(), { user: null });
});

test('sign-out cancels an in-flight sign-in and overlapping sign-ins are rejected', async () => {
  let finish;
  const account = createCloudAccount(config, 'test-user', () => new Promise(resolve => { finish = resolve; }));
  const pending = account.signIn('test@example.com', 'fixture-password');
  await assert.rejects(account.signIn('test@example.com', 'fixture-password'), /in progress/);
  account.signOut();
  finish(response(signedIn));
  await assert.rejects(pending, /canceled/);
  assert.deepEqual(account.status(), { user: null });
});

test('database permission failures and revoked sessions are surfaced', async () => {
  let status = 403;
  const account = createCloudAccount(config, 'test-user', async url => url.includes('signInWithPassword') ?
    response(signedIn) : { ok: false, status });
  await account.signIn('test@example.com', 'fixture-password');
  await assert.rejects(account.checkAccess(), /denied/);
  status = 401;
  await assert.rejects(account.checkAccess(), /expired/);
  assert.deepEqual(account.status(), { user: null });
});

test('password recovery sends only an email to Firebase and does not create a session', async () => {
  const account = createCloudAccount(config, 'test-user', async (url, options) => {
    assert.match(url, /^https:\/\/identitytoolkit.googleapis.com\/v1\/accounts:sendOobCode\?/);
    assert.deepEqual(JSON.parse(options.body), { requestType: 'PASSWORD_RESET', email: 'test@example.com' });
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, undefined);
    return response({ email: 'test@example.com' });
  });
  assert.deepEqual(await account.sendPasswordReset(' test@example.com '), { sent: true });
  assert.deepEqual(account.status(), { user: null });
});

test('password recovery does not reveal unregistered email addresses', async () => {
  const account = createCloudAccount(config, 'test-user', async () => ({ ok: false, status: 400,
    json: async () => ({ error: { message: 'EMAIL_NOT_FOUND' } }) }));
  assert.deepEqual(await account.sendPasswordReset('missing@example.com'), { sent: true });
});

test('password recovery rejects invalid input before making a network request', async () => {
  let requests = 0;
  const account = createCloudAccount(config, 'test-user', async () => { requests++; });
  for (const input of ['', 'missing-address', null, 'a@b.com\r\ninjected']) {
    await assert.rejects(account.sendPasswordReset(input), /valid email/);
  }
  assert.equal(requests, 0);
});

test('password recovery handles connection errors, rate limiting and overlapping requests', async () => {
  let finish;
  const account = createCloudAccount(config, 'test-user', () => new Promise(resolve => { finish = resolve; }));
  const pending = account.sendPasswordReset('test@example.com');
  await assert.rejects(account.sendPasswordReset('test@example.com'), /in progress/);
  finish({ ok: false, status: 429, json: async () => ({}) });
  await assert.rejects(pending, /Too many/);
  const offline = createCloudAccount(config, 'test-user', async () => { throw Error('Offline'); });
  await assert.rejects(offline.sendPasswordReset('test@example.com'), /connection/);
});
