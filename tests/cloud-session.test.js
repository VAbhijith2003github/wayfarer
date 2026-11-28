const test = require('node:test');
const assert = require('node:assert/strict');
const { createCloudAccount } = require('../src/desktop/cloud/cloud-account');
function setup() {
  let saved, offline = false, revoked = false, renewals = 0, now = 100000;
  const storage = { load: () => structuredClone(saved), save: s => { saved = structuredClone(s); }, clear: () => { saved = null; } };
  const response = (status, body) => ({ status, ok: status < 300, json: async () => body });
  const request = async url => {
    if (offline) throw Error('offline');
    if (url.includes('signInWithPassword')) return response(200, { localId: 'user', email: 'test@example.com', idToken: 'first', refreshToken: 'refresh', expiresIn: '3600' });
    if (url.includes('securetoken')) {
      renewals++; return revoked ? response(400, {}) : response(200, { user_id: 'user', id_token: 'renewed', refresh_token: 'rotated', expires_in: '3600' });
    }
    return response(404, {});
  };
  return { create: () => createCloudAccount({ projectId: 'fixture', apiKey: 'fixture' }, 'user', request, { storage, now: () => now }),
    expire: () => { now += 3600001; }, offline: v => { offline = v; }, revoke: () => { revoked = true; }, renewals: () => renewals, saved: () => saved };
}
test('persistent sign-in survives close/reopen and concurrent requests share automatic renewal', async () => {
  const env = setup(), a = env.create(); await a.signIn('test@example.com', 'secret'); a.close();
  const b = env.create(); assert.equal(b.status().user.uid, 'user'); env.expire();
  await Promise.all([b.checkAccess(), b.checkAccess(), b.checkAccess()]);
  assert.equal(env.renewals(), 1); assert.equal(env.saved().refreshToken, 'rotated');
  b.signOut(); assert.equal(env.create().status().user, null);
});
test('offline expiration preserves remembered identity and revoked refresh clears credentials', async () => {
  const env = setup(), a = env.create(); await a.signIn('test@example.com', 'secret'); env.expire(); env.offline(true);
  await assert.rejects(a.checkAccess(), /offline/); assert.equal(a.status().user.uid, 'user');
  env.offline(false); await a.checkAccess(); env.expire(); env.revoke();
  await assert.rejects(a.checkAccess(), /expired/); assert.equal(a.status().user, null); assert.equal(env.saved(), null);
});
