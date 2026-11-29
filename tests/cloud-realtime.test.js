const test = require('node:test');
const assert = require('node:assert/strict');
const { createRealtimeClient, createRealtimeSession } = require('../src/desktop/cloud/cloud-realtime');

test('one user-scoped listener pair delivers deltas and quota failure closes both streams', async () => {
  const listeners = [], events = []; let released = 0, terminated = 0;
  const sdk = {
    initializeServerApp: (config, settings) => { assert.equal(settings.authIdToken, 'test-token'); return {}; },
    getAuth: () => ({ authStateReady: async () => {}, currentUser: { uid: 'test-user' } }),
    query: (collection) => collection, limit: value => value,
    getFirestore: () => ({}), collection: (db, ...path) => path.join('/'), doc: (db, ...path) => path.join('/'),
    onSnapshot: (path, next, error) => { listeners.push({ path, next, error }); return () => released++; },
    terminate: async () => { terminated++; }, deleteApp: async () => {}
  };
  const close = await createRealtimeClient({}, sdk)({ uid: 'test-user', token: 'test-token' }, event => events.push(event));
  assert.deepEqual(listeners.map(l => l.path), ['users/test-user/workspaceRecords', 'users/test-user/liveTimer/current']);
  const record = { id: require('../src/domain/workspace-sync').workspaceKey('task', 'test'), kind: 'task', key: 'test', data: null };
  const change = type => ({ type, doc: { id: record.id, data: () => ({ payload: JSON.stringify(record) }) } });
  listeners[0].next({ metadata: { fromCache: true } });
  assert.equal(events.length, 0);
  listeners[0].next({ metadata: { fromCache: false }, size: 1, docChanges: () => [change('added')] });
  assert.deepEqual(events[0], { kind: 'workspace', records: [record] });
  listeners[1].next({ metadata: { fromCache: false } });
  assert.equal(events[1].kind, 'timer');
  listeners[0].error({ code: 'resource-exhausted' });
  assert.equal(events[2].code, 'quota');
  assert.equal(released, 2); close(); assert.equal(released, 2);
  await Promise.resolve(); assert.equal(terminated, 1);
});

test('live sessions do not resubscribe during idle updates; only token expiry schedules renewal', async () => {
  const schedules = [], events = []; let connections = 0, closed = 0, source;
  const manager = createRealtimeSession({
    credentials: async () => ({ uid: 'test-user', token: 'test-token', expiresAt: 3600000 }), now: () => 0,
    schedule: (callback, delay) => { schedules.push({ callback, delay }); return schedules.length; }, cancel: () => {},
    connect: async (session, emit) => { connections++; source = emit; return () => closed++; }
  });
  const emit = event => events.push(event);
  await manager.start(emit);
  for (let i = 0; i < 50; i++) { source({ kind: 'workspace', records: [] }); await manager.start(emit); }
  assert.equal(connections, 1); assert.equal(schedules.length, 1);
  assert.equal(schedules[0].delay, 3570000);
  manager.stop(); source({ kind: 'timer' });
  assert.equal(events.length, 50, 'late callbacks from a closed account are ignored');
  assert.equal(closed, 1);
});

test('sign-out during listener setup releases the eventual subscription and cannot leak another account', async () => {
  let finish, closed = 0; const events = [];
  const manager = createRealtimeSession({ credentials: async () => ({ uid: 'old-user', expiresAt: 3600000 }),
    connect: async (session, emit) => { await new Promise(resolve => { finish = resolve; }); emit({ kind: 'timer' }); return () => closed++; }
  });
  const starting = manager.start(event => events.push(event));
  await Promise.resolve(); manager.stop(); finish(); await starting;
  assert.equal(closed, 1); assert.deepEqual(events, []);
});

test('quota termination does not schedule automatic reconnects or renewed database reads', async () => {
  let scheduled = 0;
  const manager = createRealtimeSession({ credentials: async () => ({ uid: 'test-user', expiresAt: 3600000 }),
    connect: async (session, emit) => { emit({ kind: 'error', code: 'quota' }); return () => {}; },
    schedule: () => { scheduled++; }, cancel: () => {}
  });
  await manager.start(() => {});
  assert.equal(scheduled, 0); manager.stop();
});

function fakeSdk() {
  const listeners = [], queries = [];
  return { listeners, queries, sdk: {
    initializeServerApp: () => ({}), getFirestore: () => ({}),
    getAuth: () => ({ authStateReady: async () => {}, currentUser: { uid: 'user' } }),
    collection: () => 'workspace', doc: () => 'timer',
    where: (...args) => ({ where: args }), orderBy: field => ({ orderBy: field }), limit: limit => ({ limit }),
    query: (collection, ...constraints) => { const query = { collection, constraints }; queries.push(query); return query; },
    onSnapshot: (query, next, error) => { const listener = { query, next, error, closed: false }; listeners.push(listener); return () => { listener.closed = true; }; },
    terminate: async () => {}, deleteApp: async () => {}
  } };
}
const changedRecord = (key, seconds, type = 'added') => {
  const record = { id: require('../src/domain/workspace-sync').workspaceKey('task', key), kind: 'task', key, data: null };
  return { type, doc: { id: record.id, data: () => ({ payload: JSON.stringify(record), modifiedAt: { seconds, nanoseconds: 0 } }) } };
};

test('24 token renewals read a timestamp boundary rather than the entire 100-record workspace', async () => {
  const { createCloudSafety } = require('../src/desktop/cloud/cloud-safety');
  const safety = createCloudSafety({ projectId: 'fixture' }), mock = fakeSdk(), events = [];
  const connect = createRealtimeClient({}, mock.sdk, { safety });
  for (let hour = 0; hour < 24; hour++) {
    const close = await connect({ uid: 'user', token: 'fixture' }, event => events.push(event));
    const changes = hour === 0 ? Array.from({ length: 100 }, (_, n) => changedRecord('task-' + n, n + 1)) : [changedRecord('task-99', 100)];
    mock.listeners.at(-2).next({ metadata: { fromCache: false }, size: changes.length, docChanges: () => changes });
    mock.listeners.at(-1).next({ metadata: { fromCache: false } });
    if (hour) assert.deepEqual(mock.queries.at(-1).constraints[0], { where: ['modifiedAt', '>=', { seconds: 100, nanoseconds: 0 }] });
    close();
  }
  assert.equal(safety.check().reads, 147);
  assert.equal(events.filter(event => event.kind === 'error').length, 0);
  assert.equal(mock.queries[0].constraints.at(-1).limit, 1001);
});

test('oversized snapshots stop both listeners without applying an incomplete workspace', async () => {
  const mock = fakeSdk(), events = [];
  const close = await createRealtimeClient({}, mock.sdk)({ uid: 'user', token: 'fixture' }, event => events.push(event));
  mock.listeners[0].next({ metadata: { fromCache: false }, size: 1001, docChanges: () => [] });
  assert.equal(events.length, 1); assert.equal(events[0].code, 'quota');
  assert.ok(mock.listeners.every(listener => listener.closed)); close();
});

test('leaving a bounded query never invents a deletion; real tombstones still propagate', async () => {
  const mock = fakeSdk(), events = [];
  const close = await createRealtimeClient({}, mock.sdk)({ uid: 'user', token: 'fixture' }, event => events.push(event));
  mock.listeners[0].next({ metadata: { fromCache: false }, size: 0, docChanges: () => [changedRecord('removed', 1, 'removed')] });
  assert.deepEqual(events[0].records, []);
  mock.listeners[0].next({ metadata: { fromCache: false }, size: 1, docChanges: () => [changedRecord('deleted', 2)] });
  assert.equal(events[1].records[0].data, null); close();
});

test('quota failure during token renewal reaches the current user without scheduling a retry', async () => {
  let renew, connects = 0; const events = [];
  const manager = createRealtimeSession({
    credentials: async () => ({ uid: 'user', expiresAt: 3600000 }), now: () => 0,
    connect: async () => { if (++connects > 1) throw Object.assign(Error('Daily allowance paused.'), { code: 'quota' }); return () => {}; },
    schedule: callback => { renew = callback; return 1; }, cancel: () => {}
  });
  await manager.start(event => events.push(event)); await renew();
  assert.equal(events[0].uid, 'user'); assert.equal(events[0].code, 'quota'); assert.equal(connects, 2);
  manager.stop();
});

test('a stream that silently retries without an initial server snapshot is closed by its deadline', async () => {
  const mock = fakeSdk(), events = []; let timeout;
  const close = await createRealtimeClient({}, mock.sdk, {
    schedule: callback => { timeout = callback; return 1; }, cancel: () => {}
  })({ uid: 'user', token: 'fixture' }, event => events.push(event));
  timeout();
  assert.equal(events[0].kind, 'error'); assert.ok(mock.listeners.every(listener => listener.closed));
  close();
});
