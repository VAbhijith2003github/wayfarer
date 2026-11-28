'use strict';

// User-scoped client SDK only. Never use Admin credentials in the desktop app.
function createRealtimeClient(config, sdk = null) {
  sdk ??= { ...require('firebase/app'), ...require('firebase/auth'), ...require('firebase/firestore') };
  return async function connect(session, emit) {
    const app = sdk.initializeServerApp(config, { authIdToken: session.token });
    let stopped = false;
    const subscriptions = [];
    const close = () => {
      if (stopped) return;
      stopped = true;
      subscriptions.splice(0).forEach(unsubscribe => unsubscribe());
      // terminate closes streams before releasing this token-scoped server app.
      Promise.resolve(sdk.terminate(db)).catch(() => {}).finally(() => sdk.deleteApp(app).catch(() => {}));
    };
    const db = sdk.getFirestore(app);
    try {
      const auth = sdk.getAuth(app);
      await auth.authStateReady();
      if (auth.currentUser?.uid !== session.uid) throw Error('The live connection could not verify your account.');
      const failed = error => {
        if (stopped) return;
        const quota = error.code === 'resource-exhausted' || error.code === 'firestore/resource-exhausted';
        emit({ kind: 'error', code: quota ? 'quota' : 'connection', error: quota
          ? 'Cloud quota reached. Changes stay on this device. Retry when quota is available.'
          : 'Live sync disconnected. Your local changes are safe. Reconnect or retry sync.' });
        close();
      };
      subscriptions.push(sdk.onSnapshot(sdk.collection(db, 'users', session.uid, 'workspaceRecords'), snapshot => {
        if (stopped || snapshot.metadata.fromCache) return;
        try {
          const records = snapshot.docChanges().map(change => {
            const record = JSON.parse(change.doc.data().payload);
            if (!require('../../domain/workspace-sync').validWorkspaceRecord(record) || record.id !== change.doc.id) throw Error('Invalid cloud record.');
            return change.type === 'removed' ? { ...record, data: null } : record;
          });
          emit({ kind: 'workspace', records });
        } catch { failed({}); }
      }, failed));
      subscriptions.push(sdk.onSnapshot(sdk.doc(db, 'users', session.uid, 'liveTimer', 'current'), snapshot => {
        if (!stopped && !snapshot.metadata.fromCache) emit({ kind: 'timer' });
      }, failed));
      return close;
    } catch (error) { close(); throw error; }
  };
}

// Owns one listener pair, independent of renderer re-renders. Reconnect only on
// account/connection events or token expiry, never by repeatedly reading data.
function createRealtimeSession({ connect, credentials, now = Date.now, schedule = setTimeout, cancel = clearTimeout }) {
  let generation = 0, release = null, renewal = null, owner = null, active = null;
  function stop() {
    generation++; if (renewal) cancel(renewal); renewal = null;
    release?.(); release = null; owner = null; active = null;
  }
  async function start(emit, force = false) {
    if (active && owner === emit && !force) return active;
    stop(); owner = emit;
    const attempt = generation;
    active = (async () => {
      const session = await credentials();
      if (attempt !== generation) return;
      let terminal = false;
      const unsubscribe = await connect(session, event => {
        if (attempt !== generation) return;
        if (event.kind === 'error') { terminal = true; if (renewal) cancel(renewal); renewal = null; }
        emit({ ...event, uid: session.uid });
      });
      if (attempt !== generation) { unsubscribe(); return; }
      release = unsubscribe;
      if (!terminal) renewal = schedule(() => start(emit, true).catch(() => emit({ kind: 'error', uid: session.uid, code: 'connection', error: 'Live sync needs to reconnect.' })), Math.max(1000, session.expiresAt - now() - 30000));
    })();
    try { await active; } catch (error) { if (attempt === generation) stop(); throw error; }
  }
  return { start, stop };
}
module.exports = { createRealtimeClient, createRealtimeSession };
