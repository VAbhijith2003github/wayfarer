const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createCloudClient } = require('../src/renderer/cloud/client');
const { workspaceKey } = require('../src/domain/workspace-sync');
const { firebaseFixture } = require('./fake-firebase');
const config = { projectId: 'fixture', allowedUid: 'user' };
const record = name => ({ id: workspaceKey('project', name), kind: 'project', key: name, operationId: crypto.randomUUID(), data: { value: { id: name, name } } });
const settle = () => new Promise(resolve => setImmediate(resolve));
async function setup(db = firebaseFixture(), options) {
  const fixture = db.client(options), client = createCloudClient(config, fixture.sdk, fixture.host);
  await client.signIn('fixture@example.com', 'fixture');
  return { db, fixture, client };
}

test('uses persistent browser cache and SDK Auth; public status never exposes credentials', async () => {
  const { fixture, client } = await setup();
  assert.equal(fixture.instance.settings.localCache.type, 'persistent');
  assert.deepEqual(await client.status(), { user: { uid: 'user', email: 'fixture@example.com' } });
  assert.ok(Object.keys(fixture.authEntries).length > 0);
  assert.equal(JSON.stringify(await client.status()).includes('token'), false);
  await client.signOut(); assert.deepEqual(await client.status(), { user: null });
});

test('SDK handles hosted custom tokens; an unapproved account is signed out before database access', async () => {
  const db = firebaseFixture(), good = db.client(), bad = db.client({ uid: 'another-user' });
  const client = createCloudClient(config, good.sdk, good.host);
  assert.equal((await client.signInGoogle()).user.uid, 'user');
  const forbidden = createCloudClient(config, bad.sdk, bad.host);
  await assert.rejects(forbidden.signIn('fixture@example.com', 'fixture'), /restricted/);
  assert.equal((await forbidden.status()).user, null); assert.equal(bad.instance.reads, 0);
});

test('authorized accounts keep records and shared timers in their own UID paths', async () => {
  const db = firebaseFixture(), config = { projectId: 'fixture', allowedUid: 'college', allowedUids: ['college', 'personal'] };
  const a = db.client({ uid: 'college' }), b = db.client({ uid: 'personal' });
  const college = createCloudClient(config, a.sdk, a.host), personal = createCloudClient(config, b.sdk, b.host);
  await college.signInGoogle(); await personal.signInGoogle();
  const received = []; personal.onChange(event => received.push(event));
  await college.watch(); await personal.watch(); await settle();
  const first = record('same-id'), second = structuredClone(first); second.operationId = crypto.randomUUID(); second.data.value.name = 'Personal record';
  await college.uploadWorkspace([first]); await personal.uploadWorkspace([second]); await settle();
  assert.equal(db.docs.get('users/college/workspaceRecords/' + first.id).payload, JSON.stringify({ id: first.id, kind: first.kind, key: first.key, data: first.data }));
  assert.match(db.docs.get('users/personal/workspaceRecords/' + first.id).payload, /Personal record/);
  assert.ok(!received.some(event => event.records?.some(value => value.data?.value?.name === 'same-id')));
  const command = () => ({ action: 'start', operationId: crypto.randomUUID(), version: null, mode: 'rest', duration: 60000, issuedAt: Date.now() });
  const timerA = await college.commandLiveTimer(command()), timerB = await personal.commandLiveTimer(command());
  assert.notEqual(timerA.timer.id, timerB.timer.id);
  assert.ok(db.docs.has('users/college/liveTimer/current')); assert.ok(db.docs.has('users/personal/liveTimer/current'));
  await college.unwatch(); await personal.unwatch();
});

test('retiring a legacy Area physically removes its cloud document', async () => {
  const { db, client } = await setup();
  await client.watch();
  const area = { id: workspaceKey('area', 'Mind'), kind: 'area', key: 'Mind', operationId: crypto.randomUUID(), data: { value: { id: 'Mind', name: 'Learning', xp: 25 } } };
  const key = 'users/user/workspaceRecords/' + area.id;
  await client.uploadWorkspace([area]);
  await settle();
  assert.equal(db.docs.has(key), true);
  await client.uploadWorkspace([{ ...area, operationId: crypto.randomUUID(), data: null }]);
  await settle();
  assert.equal(db.docs.has(key), false);
});

test('shared focus project patch keeps the cloud timer duration', async () => {
  const { db, client } = await setup();
  const key = 'shared:timer:0', id = workspaceKey('session', key), path = 'users/user/workspaceRecords/' + id;
  const original = { id, kind: 'session', key, data: { value: { quest: 'task', mode: 'focus', start: 100, duration: 5000, project: null, sharedSessionId: 'timer', segment: 0 } } };
  db.docs.set(path, { payload: JSON.stringify(original), operationId: 'timer-write' });
  await client.watch();
  const edit = { ...original, operationId: crypto.randomUUID(), data: { value: { ...original.data.value, duration: 1000, project: 'project' } } };
  const result = await client.uploadWorkspace([edit]);
  const saved = JSON.parse(db.docs.get(path).payload);
  assert.equal(saved.data.value.project, 'project');
  assert.equal(saved.data.value.duration, 5000);
  assert.equal(result.serverRecords[0].data.value.duration, 5000);
});

test('an in-flight upload cannot move into another account after authentication changes', async () => {
  const fixture = firebaseFixture().client({ uid: 'college' });
  let auth;
  const initialize = fixture.sdk.initializeAuth;
  fixture.sdk.initializeAuth = (...args) => (auth = initialize(...args));
  const client = createCloudClient({ projectId: 'fixture', allowedUids: ['college', 'personal'] }, fixture.sdk, fixture.host);
  await client.signInGoogle();
  const cached = fixture.sdk.getDocFromCache;
  fixture.sdk.getDocFromCache = async ref => {
    const result = await cached(ref);
    auth.currentUser = { uid: 'personal', email: 'personal@example.com' };
    return result;
  };
  await assert.rejects(client.uploadWorkspace([record('college-draft')]), /account changed/);
  assert.equal(fixture.instance.writes, 0);
});

test('password recovery validates locally and keeps unknown emails private', async () => {
  const db = firebaseFixture(), fixture = db.client(); let requests = 0;
  fixture.sdk.sendPasswordResetEmail = async () => { requests++; throw Object.assign(Error('unknown'), { code: 'auth/user-not-found' }); };
  const client = createCloudClient(config, fixture.sdk, fixture.host);
  await assert.rejects(client.sendPasswordReset('invalid'), /valid email/);
  assert.equal(requests, 0);
  assert.deepEqual(await client.sendPasswordReset('test@example.com'), { sent: true });
  assert.equal((await client.status()).user, null);
});

test('one listener pair remains attached through repeated watch calls and idle state updates', async () => {
  const { fixture, client } = await setup();
  await client.watch(); await settle();
  for (let n = 0; n < 100; n++) await client.watch();
  assert.equal(fixture.instance.listeners.length, 2);
  const initial = fixture.instance.reads;
  for (let n = 0; n < 10; n++) await client.status();
  assert.equal(fixture.instance.reads, initial);
  await client.unwatch(); assert.ok(fixture.instance.listeners.every(listener => listener.closed));
});

test('writes go to one SDK batch without workspace receipt documents; another client receives the change', async () => {
  const db = firebaseFixture(), a = await setup(db), b = await setup(db), events = [];
  b.client.onChange(event => events.push(event));
  await a.client.watch(); await b.client.watch(); await settle();
  const project = record('shared'); await a.client.uploadWorkspace([project]); await settle();
  assert.equal(db.docs.size, 1);
  assert.ok([...db.docs.keys()].every(key => key.includes('/workspaceRecords/')));
  assert.ok(events.some(event => event.records?.some(remote => remote.key === 'shared')));
  assert.equal(a.fixture.instance.writes, 1);
  await a.client.unwatch(); await b.client.unwatch();
});

test('offline edits are cached immediately; SDK owns delivery without waiting for server acknowledgement', async () => {
  const { db, fixture, client } = await setup(); db.offline(true);
  const project = record('offline');
  const result = await client.uploadWorkspace([project]);
  assert.equal(result.queued, true); assert.deepEqual(result.uploaded, [project.operationId]);
  assert.equal(db.docs.size, 0); assert.equal(fixture.cache.size, 1);
  const restored = db.client({ cache: fixture.cache, authEntries: fixture.authEntries });
  const reopened = createCloudClient(config, restored.sdk, restored.host);
  assert.equal((await reopened.status()).user.uid, 'user');
  const events = []; reopened.onChange(event => events.push(event)); await reopened.watch(); await settle();
  assert.ok(events.some(event => event.fromCache && event.records?.some(record => record.key === 'offline')));
  assert.equal(restored.instance.writes, 0, 'reopening does not re-enqueue cached SDK writes');
  await reopened.unwatch();
});

test('SDK write rejection reports the affected records so the app can retain them for retry', async () => {
  const { fixture, client } = await setup();
  fixture.sdk.writeBatch = () => {
    const writes = [];
    return { set: (ref, value) => writes.push([ref.path, value]), commit: () => {
      for (const [key, value] of writes) fixture.cache.set(key, value);
      return Promise.reject(Object.assign(Error('Permission denied.'), { code: 'permission-denied' }));
    } };
  };
  const events = []; client.onChange(event => events.push(event)); const project = record('rejected');
  await client.uploadWorkspace([project]); await settle();
  const failed = events.find(event => event.kind === 'error');
  assert.deepEqual(failed.failedRecords, [project]); assert.match(failed.error, /denied/);
});

test('quota pause blocks explicit retries before SDK reads or network activation', async () => {
  const { fixture, client } = await setup(); fixture.safety.quota();
  for (let n = 0; n < 100; n++) {
    await assert.rejects(client.checkAccess(), { code: 'quota' });
    await assert.rejects(client.watch(), { code: 'quota' });
  }
  assert.equal(fixture.instance.reads, 0); assert.equal(fixture.instance.online, false);
});

test('an oversized workspace stops listeners and never applies a partial cloud result', async () => {
  const { fixture, client } = await setup(), events = [];
  client.onChange(event => events.push(event)); await client.watch(); await settle(); events.length = 0;
  fixture.instance.listeners[0].next({ size: 1001, metadata: { fromCache: false }, docChanges: () => [] });
  await settle();
  assert.equal(events[0].kind, 'error'); assert.match(events[0].error, /larger than .*build/);
  assert.ok(fixture.instance.listeners.every(listener => listener.closed));
});

test('timer listener supplies the current timer without another document download on each event', async () => {
  const { fixture, client } = await setup(); await client.watch(); await settle();
  const reads = fixture.instance.reads;
  for (let n = 0; n < 100; n++) assert.equal((await client.getLiveTimer()).timer, null);
  assert.equal(fixture.instance.reads, reads);
  await client.unwatch();
});

test('sign-out during hosted authorization cannot resurrect the account', async () => {
  const db = firebaseFixture(), fixture = db.client(); let complete;
  fixture.host.google = () => new Promise(resolve => { complete = resolve; });
  const client = createCloudClient(config, fixture.sdk, fixture.host);
  const events = []; client.onChange(event => events.push(event));
  const pending = client.signInGoogle(); await settle();
  await client.signOut(); complete({ customToken: 'late-token' });
  await assert.rejects(pending, /canceled/); assert.equal((await client.status()).user, null);
  assert.equal(events.some(event => event.kind === 'account' && event.user), false);
});

test('persistent-cache failure leaves cloud disabled instead of acknowledging writes to memory', async () => {
  const fixture = firebaseFixture().client();
  fixture.sdk.enableMultiTabIndexedDbPersistence = async () => { throw Error('Persistent cache unavailable.'); };
  const client = createCloudClient(config, fixture.sdk, fixture.host);
  await assert.rejects(client.signIn('fixture@example.com', 'fixture'), /Persistent cache/);
  await assert.rejects(client.uploadWorkspace([record('unsafe')]), /Persistent cache/);
  assert.equal(fixture.instance.writes, 0); assert.equal(fixture.instance.online, false);
});

test('a temporary local traffic pause does not become a persisted all-day quota block', async () => {
  const { fixture, client } = await setup();
  await client.watch(); await settle();
  fixture.instance.listeners[0].error(Object.assign(Error('Wait a minute before retrying.'), { code: 'quota' }));
  await settle();
  assert.doesNotThrow(() => fixture.safety.check());
  await client.watch(); assert.equal(fixture.instance.listeners.length, 4);
  await client.unwatch();
});

test('a Firestore quota error pauses networking and blocks subsequent attempts before reads', async () => {
  const { fixture, client } = await setup();
  await client.watch(); await settle();
  fixture.instance.listeners[0].error(Object.assign(Error('resource exhausted'), { code: 'resource-exhausted' }));
  await settle();
  await assert.rejects(client.watch(), { code: 'quota' });
  assert.equal(fixture.instance.online, false);
});

test('shared focus waits for the SDK to confirm pending task writes before its transaction', async () => {
  const { db, fixture, client } = await setup(); let delivered;
  fixture.sdk.waitForPendingWrites = () => new Promise(resolve => { delivered = resolve; });
  const starting = client.commandLiveTimer({ action: 'start', mode: 'focus', quest: 'new-task', duration: 60000,
    version: null, operationId: 'start-after-task', issuedAt: Date.now() });
  await settle(); assert.equal(db.docs.size, 0);
  delivered(); const result = await starting;
  assert.equal(result.timer.quest, 'new-task'); assert.ok(db.docs.has('users/user/liveTimer/current'));
});

test('reopening an interrupted local handoff acknowledges the cached operation without submitting it again', async () => {
  const { db, fixture, client } = await setup(); db.offline(true);
  const project = record('handoff'); await client.uploadWorkspace([project]);
  const recovered = db.client({ cache: fixture.cache, authEntries: fixture.authEntries });
  const reopened = createCloudClient(config, recovered.sdk, recovered.host);
  assert.deepEqual((await reopened.uploadWorkspace([project])).uploaded, [project.operationId]);
  assert.equal(recovered.instance.writes, 0);
  await reopened.uploadWorkspace([{ ...project, operationId: crypto.randomUUID() }]);
  assert.equal(recovered.instance.writes, 1, 'a deliberate new edit remains a new SDK write');
});
