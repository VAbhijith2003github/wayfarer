'use strict';

const { validWorkspaceRecord, workspaceKey } = require('../../domain/workspace-sync');
const { liveTimerTransition, validLiveTimer, sharedSessionKey } = require('../../domain/live-timer');
const readableError = error => Object.assign(Error(({
  'auth/invalid-credential': 'Sign-in failed. Check your email and password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/user-disabled': 'This account is disabled.',
  'auth/too-many-requests': 'Too many sign-in attempts. Wait before trying again.',
  'auth/network-request-failed': 'Could not connect. Check your connection and try again.',
  'permission-denied': 'Cloud access was denied. Check the account and published rules.',
  unavailable: 'Cloud connection is unavailable. Your work stays saved on this device.'
})[error.code] || error.message), { code: error.code });

// The browser SDK owns authentication renewal, IndexedDB persistence, queued
// network writes, reconnects and live updates. Local Progress files remain the
// application's save/backup format, not a second network transport.
function createCloudClient(config, sdk, host, { now = Date.now, random = () => crypto.randomUUID() } = {}) {
  const app = sdk.initializeApp(config, 'wayfarer-' + config.projectId);
  class ProtectedPersistence {
    constructor() { this.type = 'LOCAL'; }
    _isAvailable() { return host.credentials('available'); }
    _get(key) { return host.credentials('get', key); }
    _set(key, value) { return host.credentials('set', key, value); }
    _remove(key) { return host.credentials('remove', key); }
    _addListener() {} // Only the main workspace owns an Auth instance.
    _removeListener() {}
  }
  const auth = sdk.initializeAuth(app, { persistence: ProtectedPersistence });
  const db = sdk.initializeFirestore(app, {});
  // This supported (deprecated) initializer returns a failure instead of the
  // cache factory's silent memory fallback. Never acknowledge a durable offline
  // handoff unless persistent storage initialized. Keep covered by native tests.
  const persistenceReady = sdk.enableMultiTabIndexedDbPersistence(db);
  const listeners = new Set();
  let subscriptions = [], generation = 0, watchOwner = null, signingIn = false, authRevision = 0, timer = null;
  const networkOff = sdk.disableNetwork(db);
  const ready = Promise.all([auth.authStateReady(), networkOff, persistenceReady, host.credentials('available').then(available => {
    if (!available) throw Error('Windows credential protection is unavailable. Sign-in cannot be remembered safely.');
  })]);
  ready.catch(() => {});
  const emit = event => { for (const listener of listeners) listener({ uid: auth.currentUser?.uid, ...event }); };
  const allowedUids = new Set(config.allowedUids ?? [config.allowedUid]);
  const user = () => allowedUids.has(auth.currentUser?.uid) ? { uid: auth.currentUser.uid, email: auth.currentUser.email ?? '' } : null;
  const assertScope = uid => { if (!uid || user()?.uid !== uid) throw Error('The signed-in account changed. Retry in the correct workspace.'); };
  const ref = (uid, ...parts) => { assertScope(uid); return sdk.doc(db, 'users', uid, ...parts); };
  const collection = uid => { assertScope(uid); return sdk.collection(db, 'users', uid, 'workspaceRecords'); };
  const reserve = (reads = 0, writes = 0) => host.allowance('reserve', reads, writes);
  function unwatch() { generation++; subscriptions.splice(0).forEach(stop => stop()); watchOwner = null; timer = null; }
  sdk.onAuthStateChanged(auth, () => {
    if (watchOwner && watchOwner !== auth.currentUser?.uid) { unwatch(); sdk.disableNetwork(db).catch(() => {}); }
    if (!signingIn || !auth.currentUser) emit({ kind: 'account', user: user() });
  });
  async function failure(error, failedRecords = [], uid = user()?.uid) {
    if (uid && user()?.uid !== uid) return;
    const exhausted = ['resource-exhausted', 'firestore/resource-exhausted'].includes(error.code);
    const quota = error.code === 'quota' || exhausted;
    if (exhausted) await host.allowance('quota').catch(() => {});
    if (uid && user()?.uid !== uid) return;
    await sdk.disableNetwork(db);
    if (uid && user()?.uid !== uid) return;
    emit({ uid, kind: 'error', code: quota ? 'quota' : 'connection', failedRecords,
      error: exhausted ? 'Cloud quota reached. Your work stays saved locally. Try again after the Pacific day resets.' : readableError(error).message });
  }
  async function signedIn() {
    await ready;
    if (!user()) throw Error('Sign in to an authorized account before syncing.');
    return user().uid;
  }
  async function signIn(action) {
    if (signingIn) throw Error('Sign-in is already in progress.');
    const attempt = ++authRevision; signingIn = true;
    try {
      await ready; unwatch(); await sdk.disableNetwork(db); await action();
      if (attempt !== authRevision) { await sdk.signOut(auth); throw Error('Sign-in canceled.'); }
      if (!user()) { await sdk.signOut(auth); throw Error('Cloud sync is restricted to the configured accounts.'); }
      emit({ kind: 'account', user: user() });
      return { user: user() };
    } catch (error) { throw readableError(error); }
    finally { signingIn = false; }
  }
  function readTimer(snapshot) {
    if (!snapshot.exists()) return { timer: null, lastSegment: null, ended: null, version: null };
    const value = JSON.parse(snapshot.data().payload);
    if (!validLiveTimer(value.timer ?? null)) throw Error('The shared timer is invalid.');
    return { ...value, version: snapshot.data().version ?? null };
  }
  return {
    device: host.device,
    preview: host.preview !== false,
    async status() { await ready; return { user: user() }; },
    signIn: (email, password) => signIn(() => sdk.signInWithEmailAndPassword(auth, email.trim(), password)),
    signInGoogle: () => signIn(async () => { const result = await host.google(); await sdk.signInWithCustomToken(auth, result.customToken); }),
    async signOut() { authRevision++; await host.cancelGoogle(); unwatch(); await sdk.disableNetwork(db); await sdk.signOut(auth); return { user: null }; },
    async sendPasswordReset(email) {
      if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Enter a valid email address.');
      try { await sdk.sendPasswordResetEmail(auth, email); }
      catch (error) { if (error.code !== 'auth/user-not-found') throw readableError(error); }
      return { sent: true };
    },
    async checkAccess() { const uid = await signedIn(); await reserve(1); await sdk.enableNetwork(db); await sdk.getDocFromServer(ref(uid)); return { connected: true }; },
    onChange(callback) { listeners.add(callback); return () => listeners.delete(callback); },
    async watch({ cacheOnly = false } = {}) {
      const uid = await signedIn();
      if (watchOwner === auth.currentUser.uid) return { connected: true };
      if (!cacheOnly) await host.allowance('check');
      unwatch(); watchOwner = auth.currentUser.uid;
      const current = generation, maximum = 1000;
      try {
        if (!cacheOnly) await reserve(maximum + 2);
        if (current !== generation) return { connected: false };
        await (cacheOnly ? sdk.disableNetwork(db) : sdk.enableNetwork(db));
      } catch (error) {
        if (current === generation) unwatch();
        await sdk.disableNetwork(db); throw error;
      }
      if (current !== generation) return { connected: false };
      let firstServer = true, firstTimerServer = true, chain = Promise.resolve();
      const fail = error => { if (current === generation) { unwatch(); failure(error, [], uid).catch(() => {}); } };
      subscriptions.push(sdk.onSnapshot(sdk.query(collection(uid), sdk.limit(maximum + 1)), { includeMetadataChanges: true }, snapshot => {
        chain = chain.then(async () => {
          if (current !== generation) return;
          if (snapshot.size > maximum) throw Object.assign(Error('Cloud sync paused: this workspace is larger than this build supports. Your local saves are available.'), { code: 'capacity' });
          if (!cacheOnly && !snapshot.metadata.fromCache) {
            if (firstServer) { await host.allowance('refund', maximum + 1 - Math.max(1, snapshot.size)); firstServer = false; }
            else await reserve(Math.max(1, snapshot.docChanges().length));
          }
          const records = snapshot.docChanges().filter(change => change.type !== 'removed').map(change => {
            const record = JSON.parse(change.doc.data().payload);
            if (!validWorkspaceRecord(record) || record.id !== change.doc.id) throw Error('Invalid cloud record.');
            return record;
          });
          if (current === generation) emit({ uid, kind: 'workspace', records, fromCache: snapshot.metadata.fromCache, pending: snapshot.metadata.hasPendingWrites });
        }).catch(fail);
      }, fail));
      subscriptions.push(sdk.onSnapshot(ref(uid, 'liveTimer', 'current'), { includeMetadataChanges: true }, snapshot => {
        chain = chain.then(async () => {
          if (current !== generation) return;
          if (!cacheOnly && !snapshot.metadata.fromCache && !firstTimerServer) await reserve(1);
          if (!snapshot.metadata.fromCache) firstTimerServer = false;
          timer = readTimer(snapshot);
          if (current === generation) emit({ uid, kind: 'timer', fromCache: snapshot.metadata.fromCache });
        }).catch(fail);
      }, fail));
      return { connected: true };
    },
    async unwatch() { unwatch(); await sdk.disableNetwork(db); return { connected: false }; },
    async uploadWorkspace(records) {
      const uid = await signedIn();
      if (!Array.isArray(records) || records.length > 20 || records.some(record => !validWorkspaceRecord(record) || typeof record.operationId !== 'string' || !/^[A-Za-z0-9_-]{1,180}$/.test(record.operationId))) throw Error('Invalid workspace changes.');
      const changed = [];
      for (const record of records) {
        // A crash may leave the file dirty after IndexedDB already accepted it.
        // Reconcile that handoff before the startup listener enables networking.
        const cached = await sdk.getDocFromCache(ref(uid, 'workspaceRecords', record.id)).catch(error => {
          if (error.code === 'unavailable') return null; throw error;
        });
        if (!(record.kind === 'area' && record.data === null) && cached?.exists() && cached.data().operationId === record.operationId &&
            cached.data().payload === JSON.stringify({ id: record.id, kind: record.kind, key: record.key, data: record.data })) continue;
        changed.push(record);
      }
      if (!changed.length) return { uploaded: records.map(record => record.operationId), queued: true };
      const projectUpdates = changed.filter(record => record.kind === 'session' && record.data?.value?.sharedSessionId);
      const ordinary = changed.filter(record => !projectUpdates.includes(record));
      const serverRecords = [];
      if (projectUpdates.length) {
        await reserve(projectUpdates.length, projectUpdates.length);
        serverRecords.push(...await sdk.runTransaction(db, async transaction => {
          const snapshots = await Promise.all(projectUpdates.map(record => transaction.get(ref(uid, 'workspaceRecords', record.id))));
          return snapshots.map((snapshot, index) => {
            const record = projectUpdates[index];
            if (!snapshot.exists()) throw Error('The shared focus interval is not in the cloud yet. Retry sync.');
            const remote = JSON.parse(snapshot.data().payload);
            if (!validWorkspaceRecord(remote) || remote.id !== record.id || !remote.data?.value?.sharedSessionId || typeof record.data.value.project !== 'string') throw Error('The shared focus interval needs checking.');
            const corrected = { ...remote, data: { ...remote.data, value: { ...remote.data.value, project: record.data.value.project } } };
            if (remote.data.value.project !== corrected.data.value.project) transaction.set(ref(uid, 'workspaceRecords', record.id), {
              payload: JSON.stringify(corrected), operationId: record.operationId, modifiedAt: sdk.serverTimestamp()
            });
            return corrected;
          });
        }));
      }
      if (ordinary.length) {
        await reserve(0, ordinary.length);
        const batch = sdk.writeBatch(db);
        for (const record of ordinary) {
          const { id, kind, key, data } = record;
          if (kind === 'area' && data === null) batch.delete(ref(uid, 'workspaceRecords', id));
          else batch.set(ref(uid, 'workspaceRecords', id), { payload: JSON.stringify({ id, kind, key, data }), operationId: record.operationId, modifiedAt: sdk.serverTimestamp() });
        }
        // IndexedDB owns delivery after the local cache accepts the batch.
        const committed = batch.commit();
        committed.catch(error => failure(error, ordinary, uid)).catch(() => {});
        for (const record of ordinary) {
          const saved = await sdk.getDocFromCache(ref(uid, 'workspaceRecords', record.id));
          const expected = JSON.stringify({ id: record.id, kind: record.kind, key: record.key, data: record.data });
          if (record.kind === 'area' && record.data === null ? saved.exists() : !saved.exists() || saved.data().payload !== expected) throw Error('Could not cache these changes locally.');
        }
      }
      return { uploaded: records.map(record => record.operationId), queued: true, serverRecords };
    },
    async getLiveTimer() { const uid = await signedIn(); if (timer) return timer; await reserve(1); const value = readTimer(await sdk.getDoc(ref(uid, 'liveTimer', 'current'))); assertScope(uid); timer = value; return timer; },
    async commandLiveTimer(command) {
      const uid = await signedIn();
      if (!command || typeof command.operationId !== 'string' || !/^[A-Za-z0-9_-]{1,180}$/.test(command.operationId) || !['start', 'pause', 'resume', 'end', 'expire', 'sleep'].includes(command.action) ||
          !Number.isFinite(command.issuedAt) || command.version !== null && (typeof command.version !== 'string' || command.version.length > 100) ||
          command.project != null && (typeof command.project !== 'string' || command.project.length > 180)) throw Error('Invalid shared timer action.');
      await host.allowance('check');
      if (command.action === 'start') {
        let timeout;
        try {
          await Promise.race([sdk.waitForPendingWrites(db), new Promise((resolve, reject) => {
            timeout = setTimeout(() => reject(Error('Reconnect and finish syncing your task before starting shared focus.')), 9000);
          })]);
        } finally { clearTimeout(timeout); }
      }
      return sdk.runTransaction(db, async transaction => {
        await reserve(2);
        const marker = ref(uid, 'liveTimerOperations', command.operationId);
        const prior = await transaction.get(marker), current = readTimer(await transaction.get(ref(uid, 'liveTimer', 'current')));
        if (prior.exists()) {
          if (prior.data().command !== JSON.stringify(command)) throw Error('This timer action does not match its saved request.');
          return { ...current, replayed: true };
        }
        const sleeping = command.action === 'sleep';
        if (sleeping && (!Number.isFinite(command.sleepAt) || command.sleepAt > now() + 60000 || !validLiveTimer(command.sleepTimer) || command.sleepTimer.started === null)) throw Error('Invalid sleep pause.');
        let source = current;
        if (current.version !== command.version) {
          const original = command.sleepTimer;
          const expired = sleeping && current.timer === null && current.ended?.reason === 'complete' && current.ended.trigger === 'expire' && current.ended.id === original.id &&
            current.lastSegment?.sharedSessionId === original.id && current.lastSegment.segment === original.segment && current.lastSegment.start === original.started &&
            command.sleepAt >= original.started && command.sleepAt < original.started + original.remaining;
          if (!expired) return { ...current, conflict: true };
          source = { ...current, timer: original, ended: null };
        }
        if (['start', 'resume'].includes(command.action) && now() - command.issuedAt > 90000) return { ...current, conflict: true };
        const next = liveTimerTransition(source, sleeping ? 'pause' : command.action, command,
          sleeping ? Math.max(source.timer?.started ?? 0, Math.min(now(), command.sleepAt)) : now(), random);
        if (next === current) return current;
        const value = { timer: next.timer, lastSegment: next.lastSegment, ended: next.ended }, version = random();
        const segment = value.lastSegment && JSON.stringify(value.lastSegment) !== JSON.stringify(current.lastSegment);
        await reserve(0, segment ? 3 : 2);
        transaction.set(ref(uid, 'liveTimer', 'current'), { payload: JSON.stringify(value), version });
        if (segment) {
          const key = sharedSessionKey(value.lastSegment), record = { id: workspaceKey('session', key), kind: 'session', key, data: { value: value.lastSegment } };
          if (!validWorkspaceRecord(record)) throw Error('Invalid focus interval.');
          transaction.set(ref(uid, 'workspaceRecords', record.id), { payload: JSON.stringify(record), modifiedAt: sdk.serverTimestamp() });
        }
        transaction.set(marker, { command: JSON.stringify(command) });
        return { ...value, version };
      }, { maxAttempts: 3 }).then(value => { assertScope(uid); timer = value; return value; }).catch(error => { throw readableError(error); });
    }
  };
}
module.exports = { createCloudClient };
