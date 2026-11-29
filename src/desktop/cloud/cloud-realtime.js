'use strict';

// User-scoped client SDK only. Never use Admin credentials in the desktop app.
function createRealtimeClient(config, sdk = null, { safety, maximum = 1000, schedule = setTimeout, cancel = clearTimeout } = {}) {
  sdk ??= { ...require('firebase/app'), ...require('firebase/auth'), ...require('firebase/firestore') };
  let cursor = null, owner = null;
  return async function connect(session, emit) {
    if (owner !== session.uid) { cursor = null; owner = session.uid; }
    safety?.reserve(maximum + 2, 0);
    const app = sdk.initializeServerApp(config, { authIdToken: session.token });
    let stopped = false;
    let handshake;
    const subscriptions = [];
    const close = () => {
      if (stopped) return;
      stopped = true;
      if (handshake) cancel(handshake);
      subscriptions.splice(0).forEach(unsubscribe => unsubscribe());
      // terminate closes streams before releasing this token-scoped server app.
      Promise.resolve(sdk.terminate(db)).catch(() => {}).finally(() => sdk.deleteApp(app).catch(() => {}));
    };
    const db = sdk.getFirestore(app);
    try {
      const auth = sdk.getAuth(app);
      let authTimeout;
      try {
        await Promise.race([auth.authStateReady(), new Promise((resolve, reject) => {
          authTimeout = setTimeout(() => reject(Error('Live authentication timed out. Retry when the connection is available.')), 15000);
        })]);
      } finally { clearTimeout(authTimeout); }
      if (auth.currentUser?.uid !== session.uid) throw Error('The live connection could not verify your account.');
      const failed = error => {
        if (stopped) return;
        const quota = error.code === 'quota' || error.code === 'resource-exhausted' || error.code === 'firestore/resource-exhausted';
        if (quota && error.code !== 'quota') { try { safety?.quota(); } catch {} }
        emit({ kind: 'error', code: quota ? 'quota' : 'connection', error: quota
          ? error.code === 'quota' ? error.message : 'Cloud quota reached. Changes stay on this device until the next Pacific day.'
          : 'Live sync disconnected. Your local changes are safe. Reconnect or retry sync.' });
        close();
      };
      let firstWorkspace = true, firstTimer = true;
      // The SDK may internally back off quota failures instead of calling the
      // error observer. Do not let an unsuccessful initial stream retry forever.
      handshake = schedule(() => failed({ message: 'Live sync could not connect. Retry when the connection is available.' }), 20000);
      const connected = () => { if (!firstWorkspace && !firstTimer && handshake) { cancel(handshake); handshake = null; } };
      const collection = sdk.collection(db, 'users', session.uid, 'workspaceRecords');
      const constraints = cursor ? [sdk.where('modifiedAt', '>=', cursor), sdk.orderBy('modifiedAt')] : [];
      subscriptions.push(sdk.onSnapshot(sdk.query(collection, ...constraints, sdk.limit(maximum + 1)), snapshot => {
        if (stopped || snapshot.metadata.fromCache) return;
        try {
          const changes = snapshot.docChanges();
          if (firstWorkspace) {
            safety?.refund(maximum + 1 - Math.max(1, snapshot.size)); firstWorkspace = false; connected();
          } else safety?.reserve(Math.max(1, changes.length), 0, false);
          if (snapshot.size > maximum) throw Object.assign(Error('Cloud sync paused: this workspace exceeds the safe live-query size. Your local changes are saved.'), { code: 'quota' });
          let newest = cursor;
          const records = changes.filter(change => change.type !== 'removed').map(change => {
            const record = JSON.parse(change.doc.data().payload);
            if (!require('../../domain/workspace-sync').validWorkspaceRecord(record) || record.id !== change.doc.id) throw Error('Invalid cloud record.');
            const timestamp = change.doc.data().modifiedAt;
            if (timestamp && (!newest || timestamp.seconds > newest.seconds || timestamp.seconds === newest.seconds && timestamp.nanoseconds > newest.nanoseconds)) newest = timestamp;
            return record;
          });
          emit({ kind: 'workspace', records });
          // Inclusive boundary catches same-timestamp writes. Keep the cursor
          // only for this renderer's connection lifetime; a restart bootstraps.
          cursor = newest;
        } catch (error) { failed(error); }
      }, failed));
      subscriptions.push(sdk.onSnapshot(sdk.doc(db, 'users', session.uid, 'liveTimer', 'current'), snapshot => {
        if (!stopped && !snapshot.metadata.fromCache) {
          try { if (!firstTimer) safety?.reserve(1, 0, false); firstTimer = false; connected(); emit({ kind: 'timer' }); }
          catch (error) { failed(error); }
        }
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
    let uid;
    active = (async () => {
      const session = await credentials();
      uid = session.uid;
      if (attempt !== generation) return;
      let terminal = false;
      const unsubscribe = await connect(session, event => {
        if (attempt !== generation) return;
        if (event.kind === 'error') { terminal = true; if (renewal) cancel(renewal); renewal = null; }
        emit({ ...event, uid: session.uid });
      });
      if (attempt !== generation) { unsubscribe(); return; }
      release = unsubscribe;
      if (!terminal) renewal = schedule(() => start(emit, true).catch(() => {}), Math.max(1000, session.expiresAt - now() - 30000));
    })();
    try { await active; } catch (error) {
      if (attempt === generation) {
        stop();
        emit({ kind: 'error', uid, code: error.code === 'quota' ? 'quota' : 'connection', error: error.message || 'Live sync needs to reconnect.' });
      }
      throw error;
    }
  }
  return { start, stop };
}
module.exports = { createRealtimeClient, createRealtimeSession };
