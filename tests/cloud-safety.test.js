const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createCloudSafety, pacificDay } = require('../src/desktop/cloud/cloud-safety');
const { createCloudAccount } = require('../src/desktop/cloud/cloud-account');

test('profiles and reopened processes share one project allowance, isolated from another project', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-allowance-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const options = { directory, projectId: 'new-project', readLimit: 10, writeLimit: 5 };
  createCloudSafety(options).reserve(6, 2);
  const second = createCloudSafety(options);
  second.reserve(4, 3);
  assert.throws(() => createCloudSafety(options).reserve(1, 0), { code: 'quota' });
  assert.throws(() => second.reserve(0, 1), { code: 'quota' });
  assert.equal(createCloudSafety({ ...options, projectId: 'other-project' }).reserve(1).reads, 1);
});

test('quota circuit survives restart and resets at the Pacific date boundary, including DST', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-circuit-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  let now = Date.parse('2026-11-29T07:59:59Z');
  const options = { directory, projectId: 'fixture', now: () => now };
  createCloudSafety(options).quota();
  assert.throws(() => createCloudSafety(options).check(), { code: 'quota' });
  now += 1000;
  assert.equal(createCloudSafety(options).check().reads, 0);
  assert.equal(pacificDay(Date.parse('2026-07-02T06:59:59Z')), '2026-07-01');
});

test('bursts pause before network access and only known unused query reads are refunded', () => {
  let now = 0;
  const safety = createCloudSafety({ projectId: 'fixture', now: () => now, burstLimit: 2 });
  safety.reserve(100); safety.refund(99); safety.reserve(1);
  assert.equal(safety.check().reads, 2);
  assert.throws(() => safety.reserve(1), { code: 'quota' });
  now += 60001; assert.equal(safety.reserve(1).reads, 3);
});

test('unreadable or locked allowance fails closed instead of issuing cloud requests', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-lock-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const safety = createCloudSafety({ directory, projectId: 'fixture' });
  safety.reserve(1);
  const file = path.join(directory, fs.readdirSync(directory).find(file => file.endsWith('.json')));
  fs.writeFileSync(file, '{broken'); assert.throws(() => safety.check(), { code: 'quota' });
  fs.writeFileSync(file + '.lock', 'busy'); assert.throws(() => safety.check(), { code: 'quota' });
});

test('429 blocks repeated retries, live reconnects and reopened accounts without further requests', async () => {
  let calls = 0;
  const safety = createCloudSafety({ projectId: 'fixture' });
  const storage = { load: () => ({ projectId: 'fixture', uid: 'user', token: 'token', refreshToken: 'refresh', expiresAt: Date.now() + 3600000 }) };
  const create = () => createCloudAccount({ projectId: 'fixture' }, 'user', async () => { calls++; return { status: 429 }; }, { safety, storage });
  await assert.rejects(create().checkAccess(), { code: 'quota' });
  for (let n = 0; n < 100; n++) {
    await assert.rejects(create().checkAccess(), { code: 'quota' });
    await assert.rejects(create().watch(() => {}, true), { code: 'quota' });
  }
  assert.equal(calls, 1);
});

test('a different Firebase project cannot reuse existing session credentials', async () => {
  let requests = 0;
  const account = createCloudAccount({ projectId: 'new-project' }, 'user', async () => { requests++; }, {
    storage: { load: () => ({ projectId: 'old-project', uid: 'user', token: 'old', refreshToken: 'old', expiresAt: Date.now() + 3600000 }) }
  });
  assert.equal(account.status().user, null);
  await assert.rejects(account.checkAccess(), /Sign in/);
  assert.equal(requests, 0);
});

test('workspace uploads read only replay markers and never overwrite a later remote version', async () => {
  const { workspaceKey } = require('../src/domain/workspace-sync');
  const record = { id: workspaceKey('task', 'fixture'), kind: 'task', key: 'fixture', data: null, operationId: 'once' };
  let committed = false, reads = 0, commits = 0;
  const response = (status, body) => ({ ok: status === 200, status, json: async () => body });
  const account = createCloudAccount({ projectId: 'fixture' }, 'user', async (url, options) => {
    if (url.endsWith(':commit')) {
      commits++;
      if (committed) return response(409, {});
      const writes = JSON.parse(options.body).writes;
      assert.equal(writes[0].updateTransforms[0].setToServerValue, 'REQUEST_TIME');
      assert.deepEqual(writes[1].currentDocument, { exists: false });
      committed = true; return response(200, {});
    }
    reads++; return response(200, { fields: { payload: { stringValue: JSON.stringify({ id: record.id, kind: record.kind, key: record.key, data: record.data }) } } });
  }, { storage: { load: () => ({ projectId: 'fixture', uid: 'user', token: 'token', refreshToken: 'refresh', expiresAt: Date.now() + 3600000 }) } });
  await account.uploadWorkspace([record]); assert.equal(reads, 0);
  await account.uploadWorkspace([record]); assert.equal(reads, 1); assert.equal(commits, 2);
});
