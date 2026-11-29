const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createCloudSessionStore } = require('../src/desktop/cloud/cloud-session-store');
const encryption = { isEncryptionAvailable: () => true,
  encryptString: value => Buffer.from(Buffer.from(value).toString('base64')),
  decryptString: value => Buffer.from(value.toString(), 'base64').toString() };

test('SDK credential storage stays separate from old credentials and from another project', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-sdk-storage-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.writeFileSync(path.join(directory, 'cloud-session.bin'), 'old credentials');
  const store = createCloudSessionStore(directory, encryption, 'firebase-project-a.bin');
  const entries = { 'firebase:authUser:fixture': { uid: 'fixture', refreshToken: 'fixture-secret' } };
  store.save(entries);
  assert.deepEqual(createCloudSessionStore(directory, encryption, 'firebase-project-a.bin').load(), entries);
  assert.equal(createCloudSessionStore(directory, encryption, 'firebase-project-b.bin').load(), null);
  assert.equal(fs.readFileSync(path.join(directory, 'cloud-session.bin'), 'utf8'), 'old credentials');
  assert.equal(fs.readFileSync(path.join(directory, 'firebase-project-a.bin'), 'utf8').includes('fixture-secret'), false);
});

test('unavailable protected storage refuses credential persistence', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-sdk-storage-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const store = createCloudSessionStore(directory, { isEncryptionAvailable: () => false });
  assert.equal(store.available(), false); assert.equal(store.load(), null);
  assert.throws(() => store.save({ token: 'fixture' }), /unavailable/);
  assert.equal(fs.readdirSync(directory).length, 0);
});
