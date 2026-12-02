const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createCloudSafety, pacificDay, withCloudAllowance } = require('../src/desktop/cloud/cloud-safety');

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

test('the default burst allows 120 operations per rolling minute without lifting daily limits', () => {
  let now = 0;
  const safety = createCloudSafety({ projectId: 'default-burst-fixture', now: () => now });
  for (let i = 0; i < 120; i++) safety.reserve(1);
  assert.equal(safety.check().reads, 120);
  assert.throws(() => safety.reserve(1), { code: 'quota' });
  now = 60000;
  assert.equal(safety.reserve(1).reads, 121);
  assert.throws(() => safety.reserve(5000), { code: 'quota' });
  assert.throws(() => safety.reserve(0, 2001), { code: 'quota' });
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

test('short profile lock contention waits without losing or duplicating a reservation', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-contention-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const safety = createCloudSafety({ directory, projectId: 'fixture' });
  safety.reserve(1);
  const file = path.join(directory, fs.readdirSync(directory).find(file => file.endsWith('.json')));
  fs.writeFileSync(file + '.lock', 'busy');
  const release = setTimeout(() => fs.unlinkSync(file + '.lock'), 35);
  t.after(() => clearTimeout(release));
  assert.equal((await withCloudAllowance(safety, 'reserve', 1, 1)).reads, 2);
  assert.equal(safety.check().writes, 1);
});

test('a stuck lock remains closed and genuine quota errors are never retried', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-stuck-lock-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const safety = createCloudSafety({ directory, projectId: 'fixture' });
  safety.reserve(1);
  const file = path.join(directory, fs.readdirSync(directory).find(file => file.endsWith('.json')));
  fs.writeFileSync(file + '.lock', 'busy');
  await assert.rejects(withCloudAllowance(safety, 'reserve', 2), { code: 'connection' });
  fs.unlinkSync(file + '.lock'); assert.equal(safety.check().reads, 1);
  let calls = 0;
  await assert.rejects(withCloudAllowance({ reserve() { calls++; throw Object.assign(Error('quota'), { code: 'quota' }); } }, 'reserve'), { code: 'quota' });
  assert.equal(calls, 1);
});
