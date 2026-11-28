const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createCloudAccount } = require('../src/desktop/cloud/cloud-account');
function database() {
  const docs = new Map(); let version = 0, now = 10000, lost = false, offline = false;
  const reply = (status, body = {}) => ({ status, ok: status < 300, json: async () => structuredClone(body) });
  return { docs, advance: ms => { now += ms; }, now: () => now, lose: () => { lost = true; }, offline: value => { offline = value; },
    async request(url, options = {}) {
      if (offline) throw Error('offline');
      if (url.includes('signInWithPassword')) return reply(200, { localId: 'user', email: 'fixture@example.com', idToken: 'token', expiresIn: '3600' });
      if (url.endsWith('documents:commit')) {
        const writes = JSON.parse(options.body).writes;
        for (const w of writes) {
          const current = docs.get(w.update.name);
          if (w.currentDocument?.exists === false && current || w.currentDocument?.updateTime && current?.updateTime !== w.currentDocument.updateTime) return reply(409);
        }
        const stamp = 'version-' + (++version);
        for (const w of writes) docs.set(w.update.name, { ...w.update, updateTime: stamp });
        if (lost) { lost = false; throw Error('lost response'); }
        return reply(200, { writeResults: writes.map(() => ({ updateTime: stamp })) });
      }
      const name = decodeURIComponent(new URL(url).pathname.slice(4));
      return docs.has(name) ? reply(200, docs.get(name)) : reply(404);
    }
  };
}
async function account(db) {
  const a = createCloudAccount({ projectId: 'fixture', apiKey: 'fixture' }, 'user', db.request.bind(db), { now: db.now });
  await a.signIn('fixture@example.com', 'fixture'); return a;
}
const command = (version, action, input = {}) => ({ version, action, operationId: crypto.randomUUID(), issuedAt: 10000, ...input });
const begin = (version = null) => command(version, 'start', { quest: 'task', mode: 'focus', duration: 60000 });
test('two controllers share a single timer and stale/racing commands cannot extend logged time', async () => {
  const db = database(), a = await account(db), b = await account(db);
  const running = await a.commandLiveTimer(begin());
  assert.deepEqual(await b.getLiveTimer(), running);
  db.advance(10000);
  const [first, second] = await Promise.all([a.commandLiveTimer(command(running.version, 'pause')), b.commandLiveTimer(command(running.version, 'end'))]);
  assert.equal([first, second].filter(r => r.conflict).length, 1);
  const current = await a.getLiveTimer();
  assert.equal(current.lastSegment.duration, 10000);
  const intervals = [...db.docs.keys()].filter(key => key.includes('/workspaceRecords/session-'));
  assert.equal(intervals.length, 1);
});
test('lost response retry is idempotent and cannot restart or replace a newer timer', async () => {
  const db = database(), a = await account(db);
  const request = begin(); db.lose(); await assert.rejects(a.commandLiveTimer(request), /offline/);
  const running = await a.getLiveTimer(); db.advance(10000);
  const ended = await a.commandLiveTimer(command(running.version, 'end'));
  const newer = await a.commandLiveTimer(begin(ended.version));
  const retry = await a.commandLiveTimer(request);
  assert.equal(retry.timer.id, newer.timer.id); assert.equal(retry.replayed, true);
});
test('offline controller preserves server timer; both expiry requests record one capped interval', async () => {
  const db = database(), a = await account(db), b = await account(db);
  const running = await a.commandLiveTimer(begin()); db.offline(true);
  await assert.rejects(b.commandLiveTimer(command(running.version, 'pause')), /offline/);
  db.offline(false); db.advance(70000);
  const ended = await a.commandLiveTimer(command(running.version, 'expire'));
  const retry = await b.commandLiveTimer(command(running.version, 'expire'));
  assert.equal(ended.lastSegment.duration, 60000); assert.equal(retry.conflict, true);
  assert.equal([...db.docs.keys()].filter(k => k.includes('/workspaceRecords/session-')).length, 1);
});
test('stale offline Start and Resume requests do not start unexpectedly later', async () => {
  const db = database(), a = await account(db); db.advance(100000);
  const result = await a.commandLiveTimer(begin()); assert.equal(result.conflict, true); assert.equal(result.timer, null);
});
test('sleep retry uses suspension time after long offline period and corrects automatic expiry exactly once', async () => {
  const db = database(), a = await account(db), b = await account(db);
  const running = await a.commandLiveTimer(begin());
  const sleep = command(running.version, 'sleep', { sleepAt: 20000, sleepTimer: { ...running.timer, sharedVersion: running.version } });
  db.advance(70000); await b.commandLiveTimer(command(running.version, 'expire'));
  const paused = await a.commandLiveTimer(sleep);
  assert.equal(paused.timer.started, null); assert.equal(paused.timer.remaining, 50000); assert.equal(paused.lastSegment.duration, 10000);
  const retry = await a.commandLiveTimer(sleep); assert.equal(retry.replayed, true); assert.equal(retry.lastSegment.duration, 10000);
  assert.equal([...db.docs.keys()].filter(k => k.includes('/workspaceRecords/session-')).length, 1);
});
test('delayed sleep cannot override an explicit end or a newer session', async () => {
  const db = database(), a = await account(db); const running = await a.commandLiveTimer(begin());
  db.advance(20000); const ended = await a.commandLiveTimer(command(running.version, 'end'));
  const sleep = command(running.version, 'sleep', { sleepAt: 20000, sleepTimer: running.timer });
  assert.equal((await a.commandLiveTimer(sleep)).conflict, true);
  const newer = await a.commandLiveTimer(begin(ended.version));
  const result = await a.commandLiveTimer(sleep); assert.equal(result.conflict, true); assert.equal(result.timer.id, newer.timer.id);
});
test('sleep recovery respects an explicit end even when it was pressed after the deadline', async () => {
  const db = database(), a = await account(db); const running = await a.commandLiveTimer(begin());
  db.advance(70000); await a.commandLiveTimer(command(running.version, 'end'));
  const result = await a.commandLiveTimer(command(running.version, 'sleep', { sleepAt: 20000, sleepTimer: running.timer }));
  assert.equal(result.conflict, true); assert.equal(result.timer, null);
});
