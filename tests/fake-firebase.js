const { createCloudSafety } = require('../src/desktop/cloud/cloud-safety');

// Deterministic SDK double for app rules, not a replacement for the native
// Chromium/IndexedDB offline-restart check documented in CLOUD.md.
function firebaseFixture() {
  const docs = new Map(), clients = [];
  let now = 10000, offline = false, lost = false, transactions = Promise.resolve();
  const snapshot = (key, data, pending = false, cached = false) => ({ id: key.split('/').at(-1), exists: () => data !== undefined,
    data: () => structuredClone(data), metadata: { fromCache: cached, hasPendingWrites: pending } });
  function publish(client, pending = false) {
    for (const listener of client.listeners) {
      if (listener.closed) continue;
      const source = client.cache;
      if (listener.query.kind === 'query') {
        const rows = [...source].filter(([key]) => key.startsWith(listener.query.path + '/')).map(([key, data]) => snapshot(key, data, pending, offline || !client.online));
        listener.next({ size: rows.length, metadata: { fromCache: offline || !client.online, hasPendingWrites: pending },
          docChanges: () => rows.map(doc => ({ type: 'modified', doc })) });
      } else listener.next(snapshot(listener.query.path, source.get(listener.query.path), pending, offline || !client.online));
    }
  }
  function client({ cache = new Map(), authEntries = {}, uid = 'user' } = {}) {
    const instance = { cache, listeners: [], online: false, reads: 0, writes: 0, signIns: 0, disabled: 0 };
    clients.push(instance);
    const safety = createCloudSafety({ projectId: 'fixture', now: () => now, burstLimit: 1000 });
    let auth, persistence, authListener;
    const host = {
      device: 'A', allowance: async (method, ...args) => safety[method](...args),
      credentials: async (method, key, value) => {
        if (method === 'available') return true;
        if (method === 'set') authEntries[key] = structuredClone(value);
        if (method === 'remove') delete authEntries[key];
        return authEntries[key] ?? null;
      },
      google: async () => ({ customToken: 'fixture-token' }), cancelGoogle: async () => {}
    };
    const sign = async () => {
      instance.signIns++; auth.currentUser = { uid, email: 'fixture@example.com' };
      await persistence._set('firebase:authUser:fixture', auth.currentUser); authListener?.(auth.currentUser);
      return { user: auth.currentUser };
    };
    const sdk = {
      initializeApp: config => config,
      initializeAuth: (app, { persistence: Persistence }) => {
        persistence = new Persistence();
        auth = { currentUser: null, authStateReady: async () => { auth.currentUser ??= await persistence._get('firebase:authUser:fixture'); } };
        return auth;
      },
      onAuthStateChanged: (auth, callback) => { authListener = callback; return () => {}; },
      signInWithEmailAndPassword: sign, signInWithCustomToken: sign,
      signOut: async () => { auth.currentUser = null; await persistence._remove('firebase:authUser:fixture'); authListener?.(null); },
      sendPasswordResetEmail: async () => {},
      initializeFirestore: (app, options) => { instance.settings = options; return instance; },
      enableMultiTabIndexedDbPersistence: async () => { instance.settings.localCache = { type: 'persistent' }; },
      disableNetwork: async () => { instance.online = false; instance.disabled++; },
      enableNetwork: async () => {
        instance.online = true;
        if (!offline) for (const [key, value] of docs) cache.set(key, structuredClone(value));
      },
      doc: (db, ...parts) => ({ path: parts.join('/') }), collection: (db, ...parts) => ({ path: parts.join('/') }),
      limit: limit => ({ limit }), query: (collection, ...constraints) => ({ ...collection, kind: 'query', constraints }),
      serverTimestamp: () => ({ serverTimestamp: true }),
      waitForPendingWrites: async () => {},
      onSnapshot: (query, options, next, error) => {
        const listener = { query, next, error, closed: false }; instance.listeners.push(listener);
        queueMicrotask(() => publish(instance)); return () => { listener.closed = true; };
      },
      getDoc: async reference => {
        instance.reads++;
        if (offline) throw Error('offline');
        return snapshot(reference.path, docs.get(reference.path));
      },
      getDocFromServer: async reference => { instance.reads++; if (offline) throw Error('offline'); return snapshot(reference.path, docs.get(reference.path)); },
      getDocFromCache: async reference => snapshot(reference.path, cache.get(reference.path), true, true),
      writeBatch: () => {
        const writes = [];
        return { set: (reference, value) => writes.push([reference.path, value]), delete: reference => writes.push([reference.path, undefined]), commit: () => {
          for (const [key, value] of writes) { if (value === undefined) cache.delete(key); else cache.set(key, structuredClone(value)); }
          instance.writes += writes.length; publish(instance, true);
          if (offline || !instance.online) return new Promise(() => {});
          for (const [key, value] of writes) { if (value === undefined) docs.delete(key); else docs.set(key, structuredClone(value)); }
          for (const other of clients) {
            for (const [key, value] of writes) { if (value === undefined) other.cache.delete(key); else other.cache.set(key, structuredClone(value)); }
            publish(other);
          }
          return Promise.resolve();
        } };
      },
      runTransaction: (db, change) => {
        const perform = async () => {
          if (offline) throw Error('offline');
          const writes = [];
          const value = await change({ get: async reference => { instance.reads++; return snapshot(reference.path, docs.get(reference.path)); }, set: (reference, value) => writes.push([reference.path, value]) });
          for (const [key, value] of writes) docs.set(key, structuredClone(value));
          for (const other of clients) { for (const [key, value] of writes) other.cache.set(key, structuredClone(value)); publish(other); }
          if (lost && writes.length) { lost = false; throw Error('offline: lost response'); }
          return value;
        };
        const result = transactions.then(perform); transactions = result.catch(() => {}); return result;
      }
    };
    return { sdk, host, instance, cache, authEntries, safety };
  }
  return { client, docs, advance: ms => { now += ms; }, now: () => now, offline: value => { offline = value; }, lose: () => { lost = true; } };
}
module.exports = { firebaseFixture };
