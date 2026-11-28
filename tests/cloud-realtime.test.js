const test = require('node:test');
const assert = require('node:assert/strict');
const { createRealtimeClient, createRealtimeSession } = require('../src/desktop/cloud/cloud-realtime');

test('one user-scoped listener pair delivers deltas and quota failure closes both streams', async () => {
  const listeners = [], events = []; let released = 0, terminated = 0;
  const sdk = {
    initializeServerApp: (config, settings) => { assert.equal(settings.authIdToken, 'test-token'); return {}; },
    getAuth: () => ({ authStateReady: async () => {}, currentUser: { uid: 'test-user' } }),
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
  listeners[0].next({ metadata: { fromCache: false }, docChanges: () => [change('added')] });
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
