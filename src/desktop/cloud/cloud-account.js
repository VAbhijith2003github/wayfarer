'use strict';

function createCloudAccount(config, allowedUid, request = fetch, options = {}) {
  const storage = options.storage;
  const clock = options.now ?? Date.now;
  const safety = options.safety ?? require('./cloud-safety').createCloudSafety({ projectId: config.projectId, now: clock });
  let session = storage?.load() ?? null;
  if (session && (session.projectId !== config.projectId || session.uid !== allowedUid || typeof session.refreshToken !== 'string' || !session.refreshToken || typeof session.token !== 'string' || !Number.isFinite(session.expiresAt))) session = null;
  let refreshing = null;
  let revision = 0;
  let signingIn = false;
  let googleAbort;
  let resettingPassword = false;
  let realtime;

  function stopWatching() { realtime?.stop(); realtime = null; }

  function status() {
    if (session && session.expiresAt <= clock() && !session.refreshToken) session = null;
    return { user: session ? { uid: session.uid, email: session.email } : null };
  }

  function persist() { if (session) session.projectId = config.projectId; if (session?.refreshToken) storage?.save(session); }
  async function freshSession(force = false) {
    if (!session) throw Error('Sign in before syncing.');
    if (!force && session.expiresAt > clock() + 60000) return;
    if (!session.refreshToken) { session = null; throw Error('Your session expired. Sign in again.'); }
    if (refreshing) return refreshing;
    const current = session, attempt = revision;
    refreshing = (async () => {
      let response;
      try {
        response = await request('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(config.apiKey), {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, redirect: 'error', signal: AbortSignal.timeout(15000),
          body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: current.refreshToken }).toString()
        });
      } catch { throw Error('Cloud sync is offline. Your changes remain saved on this device.'); }
      const data = await response.json().catch(() => ({}));
      if (attempt !== revision || session !== current) throw Error('The account changed. Sync again after signing in.');
      if (!response.ok) {
        if ([400, 401, 403].includes(response.status)) { session = null; storage?.clear(); }
        throw Error(response.status >= 500 ? 'Session renewal is temporarily unavailable. Try again shortly.' : 'Your session expired. Sign in again.');
      }
      if (data.user_id !== allowedUid || typeof data.id_token !== 'string' || !data.id_token || !Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0) {
        session = null; storage?.clear(); throw Error('Session renewal could not be verified. Sign in again.');
      }
      session = { ...current, token: data.id_token, refreshToken: data.refresh_token || current.refreshToken, expiresAt: clock() + Number(data.expires_in) * 1000 };
      persist();
    })();
    try { await refreshing; } finally { refreshing = null; }
  }

  async function databaseRequest(suffix, options = {}) {
    if (!status().user) throw Error('Sign in before syncing tasks.');
    // Collection reads reserve the entire requested page before network access.
    const writes = options.body ? JSON.parse(options.body).writes?.length ?? 1 : 0;
    safety.reserve(writes ? 0 : /[?&]pageSize=100(?:&|$)/.test(suffix) ? 100 : 1, writes);
    await freshSession();
    const current = session;
    let response;
    try {
      response = await request('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(config.projectId) +
        '/databases/(default)/documents' + suffix, {
        ...options, headers: { Authorization: 'Bearer ' + current.token, 'Content-Type': 'application/json' },
        redirect: 'error', signal: AbortSignal.timeout(15000)
      });
    } catch { throw Error('Cloud sync is offline. Your changes remain saved on this device.'); }
    if (session !== current) throw Error('The account changed. Sync again after signing in.');
    if (response.status === 401) {
      if (options.renewed) { session = null; storage?.clear(); throw Error('Your session expired. Sign in again to sync.'); }
      await freshSession(true);
      return databaseRequest(suffix, { ...options, renewed: true });
    }
    if (response.status === 403) throw Error('Firestore denied task sync. Check the published rules.');
    if (response.status === 429) {
      safety.quota(); stopWatching();
      const error = Error('Cloud quota reached. Your changes remain saved on this device. Retry when quota is available.');
      error.code = 'quota'; throw error;
    }
    return response;
  }

  async function readLiveTimer() {
    if (!status().user) throw Error('Sign in to use the shared timer.');
    const response = await databaseRequest('/users/' + session.uid + '/liveTimer/current');
    if (response.status === 404) return { timer: null, lastSegment: null, ended: null, version: null };
    if (!response.ok) throw Error('Could not check the shared timer.');
    const document = await response.json();
    let value;
    try { value = JSON.parse(document.fields?.payload?.stringValue); } catch { throw Error('The shared timer could not be read.'); }
    if (!require('../../domain/live-timer').validLiveTimer(value.timer ?? null) || typeof document.updateTime !== 'string') throw Error('The shared timer is invalid.');
    return { ...value, version: document.updateTime };
  }

  return {
    status,
    async watch(emit, force = false) {
      if (!status().user) throw Error('Sign in before connecting live sync.');
      safety.check();
      if (!realtime) {
        const { createRealtimeClient, createRealtimeSession } = require('./cloud-realtime');
        realtime = createRealtimeSession({ connect: options.connectRealtime ?? createRealtimeClient(config, null, { safety }),
          credentials: async () => { await freshSession(); return { ...session }; }, now: clock });
      }
      await realtime.start(emit, force);
      return { connected: true };
    },
    stopWatching,
    getLiveTimer: readLiveTimer,
    async commandLiveTimer(command) {
      if (!command || !/^[A-Za-z0-9_-]{1,180}$/.test(command.operationId) ||
          !['start', 'pause', 'resume', 'end', 'expire', 'sleep'].includes(command.action) ||
          !Number.isFinite(command.issuedAt) ||
          (command.version !== null && (typeof command.version !== 'string' || command.version.length > 100))) throw Error('Invalid shared timer action.');
      if (!status().user) throw Error('Sign in to use the shared timer.');
      const uid = session.uid;
      const root = 'projects/' + config.projectId + '/databases/(default)/documents/users/' + uid;
      const markerPath = '/users/' + uid + '/liveTimerOperations/' + command.operationId;
      const prior = await databaseRequest(markerPath);
      if (prior.ok) {
        if ((await prior.json()).fields?.command?.stringValue !== JSON.stringify(command)) throw Error('This timer action does not match its saved request.');
        return { ...await readLiveTimer(), replayed: true };
      }
      if (prior.status !== 404) throw Error('Could not check the timer action.');
      const current = await readLiveTimer();
      const sleeping = command.action === 'sleep';
      if (sleeping && (!Number.isFinite(command.sleepAt) || command.sleepAt > clock() + 60000 ||
          !require('../../domain/live-timer').validLiveTimer(command.sleepTimer) || command.sleepTimer.started === null)) throw Error('Invalid sleep pause.');
      let source = current;
      if (current.version !== command.version) {
        // If another online device expired this exact segment while this one
        // slept offline, restore the pause at sleep time. Explicit end/resume
        // actions and newer sessions always retain their authority.
        const original = command.sleepTimer;
        const expiredSameSegment = sleeping && current.timer === null && current.ended?.reason === 'complete' && current.ended.trigger === 'expire' &&
          current.ended.id === original.id && current.lastSegment?.sharedSessionId === original.id &&
          current.lastSegment.segment === original.segment && current.lastSegment.start === original.started &&
          command.sleepAt >= original.started && command.sleepAt < original.started + original.remaining;
        if (!expiredSameSegment) return { ...current, conflict: true };
        source = { ...current, timer: original, ended: null };
      }
      // A disconnected Start/Resume must not unexpectedly start hours later.
      if (['start', 'resume'].includes(command.action) && clock() - command.issuedAt > 90000) return { ...current, conflict: true };
      const { liveTimerTransition, sharedSessionKey } = require('../../domain/live-timer');
      const next = liveTimerTransition(source, sleeping ? 'pause' : command.action, command,
        sleeping ? Math.max(source.timer?.started ?? 0, Math.min(clock(), command.sleepAt)) : clock(), require('node:crypto').randomUUID);
      if (next === current) return current;
      const value = { timer: next.timer, lastSegment: next.lastSegment, ended: next.ended };
      const writes = [{ update: { name: root + '/liveTimer/current', fields: { payload: { stringValue: JSON.stringify(value) } } },
        currentDocument: current.version ? { updateTime: current.version } : { exists: false } }];
      if (value.lastSegment && JSON.stringify(value.lastSegment) !== JSON.stringify(current.lastSegment)) {
        const { workspaceKey, validWorkspaceRecord } = require('../../domain/workspace-sync');
        const key = sharedSessionKey(value.lastSegment);
        const record = { id: workspaceKey('session', key), kind: 'session', key, data: { value: value.lastSegment } };
        if (!validWorkspaceRecord(record)) throw Error('The shared focus interval is invalid.');
        writes.push({ update: { name: root + '/workspaceRecords/' + record.id, fields: { payload: { stringValue: JSON.stringify(record) } } },
          updateTransforms: [{ fieldPath: 'modifiedAt', setToServerValue: 'REQUEST_TIME' }] });
      }
      writes.push({ update: { name: root + '/liveTimerOperations/' + command.operationId,
        fields: { command: { stringValue: JSON.stringify(command) } } }, currentDocument: { exists: false } });
      const response = await databaseRequest(':commit', { method: 'POST', body: JSON.stringify({ writes }) });
      if (!response.ok) {
        if ([400, 409, 412].includes(response.status)) return { ...await readLiveTimer(), conflict: true };
        throw Error('Could not change the shared timer. Reconnect and try again.');
      }
      const result = await response.json();
      return { ...value, version: result.writeResults[0].updateTime };
    },
    close() { stopWatching(); revision++; googleAbort?.abort(); },
    async renewSession() { await freshSession(true); return status(); },
    async signInHosted(authorize) {
      if (signingIn) throw Error('Sign-in is already in progress.');
      signingIn = true; const attempt = ++revision; googleAbort = new AbortController();
      try {
        const result = await authorize(googleAbort.signal);
        if (attempt !== revision) throw Error('Sign-in canceled.');
        const response = await request('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=' + encodeURIComponent(config.apiKey), {
          method: 'POST', redirect: 'error', signal: AbortSignal.any([googleAbort.signal, AbortSignal.timeout(15000)]),
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: result.customToken, returnSecureToken: true })
        });
        const data = await response.json().catch(() => ({}));
        if (attempt !== revision) throw Error('Sign-in canceled.');
        if (!response.ok || data.localId !== allowedUid || typeof data.idToken !== 'string' || !data.idToken ||
            typeof data.refreshToken !== 'string' || !data.refreshToken || !Number.isFinite(Number(data.expiresIn)) || Number(data.expiresIn) <= 0) throw Error('Could not sign in to the configured preview account.');
        const candidate = { uid: data.localId, email: data.email ?? '', token: data.idToken, refreshToken: data.refreshToken, expiresAt: clock() + Number(data.expiresIn) * 1000 };
        // The custom-token exchange does not always include an email. Recover
        // it from the verified Firebase user profile for the account settings UI.
        const profile = await request('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(config.apiKey), {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: candidate.token })
        });
        const user = await profile.json().catch(() => ({}));
        if (attempt !== revision) throw Error('Sign-in canceled.');
        if (!profile.ok || user.users?.[0]?.localId !== allowedUid) throw Error('Could not verify the preview account profile.');
        candidate.email = user.users[0].email ?? candidate.email; session = candidate; persist(); return status();
      } finally { signingIn = false; googleAbort = null; }
    },
    async uploadWorkspace(records) {
      const { validWorkspaceRecord } = require('../../domain/workspace-sync');
      if (!Array.isArray(records) || records.length > 20 || records.some(r => !validWorkspaceRecord(r) || !/^[A-Za-z0-9_-]{1,180}$/.test(r.operationId))) throw Error('Invalid workspace upload.');
      if (!status().user) throw Error('Sign in before syncing.');
      const root = 'projects/' + config.projectId + '/databases/(default)/documents/users/' + session.uid;
      const uploaded = [];
      for (const record of records) {
        const payload = JSON.stringify({ id: record.id, kind: record.kind, key: record.key, data: record.data });
        const marker = '/users/' + session.uid + '/workspaceOperations/' + record.operationId;
        // Commit first: the atomic create-only marker makes retries idempotent.
        // Normal uploads need zero document reads; only a replay checks its marker.
        const result = await databaseRequest(':commit', { method: 'POST', body: JSON.stringify({ writes: [
          { update: { name: root + '/workspaceRecords/' + record.id, fields: { payload: { stringValue: payload } } },
            updateTransforms: [{ fieldPath: 'modifiedAt', setToServerValue: 'REQUEST_TIME' }] },
          { update: { name: root + '/workspaceOperations/' + record.operationId, fields: { payload: { stringValue: payload } } }, currentDocument: { exists: false } }
        ] }) });
        if (!result.ok) {
          if (![400, 409, 412].includes(result.status)) throw Error('Could not upload this change. Retry sync.');
          const previous = await databaseRequest(marker);
          if (!previous.ok || (await previous.json()).fields?.payload?.stringValue !== payload) throw Error('The saved operation does not match this change.');
        }
        uploaded.push(record.operationId);
      }
      return { uploaded };
    },
    async downloadWorkspace(pageToken = '') {
      if (typeof pageToken !== 'string' || pageToken.length > 4096) throw Error('Invalid sync page.');
      if (!status().user) throw Error('Sign in before syncing.');
      const params = new URLSearchParams({ pageSize: '100' });
      if (pageToken) params.set('pageToken', pageToken);
      const response = await databaseRequest('/users/' + session.uid + '/workspaceRecords?' + params);
      if (!response.ok) throw Error('Could not download workspace changes.');
      const data = await response.json();
      const { validWorkspaceRecord } = require('../../domain/workspace-sync');
      const records = (data.documents ?? []).map(document => {
        let record;
        try { record = JSON.parse(document.fields?.payload?.stringValue); } catch { throw Error('A cloud record could not be read.'); }
        if (!validWorkspaceRecord(record) || document.name.split('/').at(-1) !== record.id) throw Error('A cloud record failed validation.');
        return record;
      });
      return { records, nextPageToken: data.nextPageToken ?? '' };
    },
    async sendPasswordReset(email) {
      if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw Error('Enter a valid email address.');
      }
      if (resettingPassword) throw Error('A reset email request is already in progress.');
      resettingPassword = true;
      try {
        let response;
        try {
          response = await request('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + encodeURIComponent(config.apiKey), {
            method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
            headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'en' },
            body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: email.trim() })
          });
        } catch { throw Error('Could not reach Firebase. Check your connection and try again.'); }
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const code = data.error?.message;
          if (code === 'EMAIL_NOT_FOUND') return { sent: true };
          if (code === 'INVALID_EMAIL') throw Error('Enter a valid email address.');
          if (response.status === 429 || code === 'TOO_MANY_ATTEMPTS_TRY_LATER' || code === 'RESET_PASSWORD_EXCEED_LIMIT') {
            throw Error('Too many reset requests. Wait before trying again.');
          }
          if (code === 'OPERATION_NOT_ALLOWED') throw Error('Email/password recovery is disabled for this Firebase project.');
          throw Error('Could not send the reset link. Try again shortly.');
        }
        return { sent: true };
      } finally { resettingPassword = false; }
    },
    async uploadTasks(records) {
      const { validTaskSyncRecord, taskSyncId } = require('../../domain/task-sync');
      if (!Array.isArray(records) || records.length > 20 || records.some(record =>
        !validTaskSyncRecord(record) || !taskSyncId(record.operationId))) throw Error('Invalid task upload.');
      if (!status().user) throw Error('Sign in before syncing tasks.');
      const uid = session.uid;
      const root = 'projects/' + config.projectId + '/databases/(default)/documents/users/' + uid;
      const uploaded = [];
      for (const record of records) {
        const marker = '/users/' + uid + '/taskSyncOperations/' + record.operationId;
        const fields = { payload: { stringValue: JSON.stringify(record.payload) }, operationId: { stringValue: record.operationId } };
        const result = await databaseRequest(':commit', { method: 'POST', body: JSON.stringify({ writes: [
          { update: { name: root + '/tasks/' + record.id, fields } },
          { update: { name: root + '/taskSyncOperations/' + record.operationId,
            fields: { taskId: { stringValue: record.id }, payload: fields.payload } }, currentDocument: { exists: false } }
        ] }) });
        if (!result.ok) {
          if (![400, 409, 412].includes(result.status)) throw Error('The task upload could not finish. Retry sync.');
          const previous = await databaseRequest(marker);
          const prior = previous.ok ? await previous.json() : null;
          if (prior?.fields?.taskId?.stringValue !== record.id || prior?.fields?.payload?.stringValue !== JSON.stringify(record.payload)) throw Error('Task operation does not match the saved change.');
        }
        uploaded.push(record.operationId);
      }
      return { uploaded };
    },
    async downloadTasks(pageToken = '') {
      if (typeof pageToken !== 'string' || pageToken.length > 4096) throw Error('Invalid task page.');
      if (!status().user) throw Error('Sign in before syncing tasks.');
      const params = new URLSearchParams({ pageSize: '100' });
      if (pageToken) params.set('pageToken', pageToken);
      const response = await databaseRequest('/users/' + session.uid + '/tasks?' + params);
      if (!response.ok) throw Error('Could not download tasks. Try again.');
      const data = await response.json();
      const { validTaskSyncRecord } = require('../../domain/task-sync');
      const records = (data.documents ?? []).map(document => {
        let payload;
        try { payload = JSON.parse(document.fields?.payload?.stringValue); }
        catch { throw Error('A cloud task could not be read.'); }
        const record = { id: document.name.split('/').at(-1), payload };
        if (!validTaskSyncRecord(record)) throw Error('A cloud task is invalid.');
        return record;
      });
      return { records, nextPageToken: data.nextPageToken ?? '' };
    },
    signOut() {
      stopWatching();
      revision++;
      googleAbort?.abort();
      session = null;
      storage?.clear();
      return status();
    },
    async signInGoogle(authorize) {
      if (signingIn) throw Error('Sign-in is already in progress.');
      signingIn = true;
      const attempt = ++revision;
      googleAbort = new AbortController();
      try {
        const google = await authorize(googleAbort.signal);
        if (attempt !== revision) throw Error('Sign-in canceled.');
        let response;
        try {
          response = await request('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + encodeURIComponent(config.apiKey), {
            method: 'POST', redirect: 'error', signal: AbortSignal.any([googleAbort.signal, AbortSignal.timeout(15000)]),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ postBody: new URLSearchParams({ id_token: google.idToken, providerId: 'google.com' }).toString(),
              requestUri: google.requestUri, returnSecureToken: true, returnIdpCredential: false })
          });
        } catch { throw Error('Could not reach Firebase. Check your connection and try again.'); }
        const data = await response.json().catch(() => ({}));
        if (attempt !== revision) throw Error('Sign-in canceled.');
        if (data.needConfirmation || data.error?.message === 'EMAIL_EXISTS') {
          throw Error('This email already has another sign-in method. Link Google to the existing Firebase test user before continuing.');
        }
        if (!response.ok || data.error) throw Error('Firebase could not complete Google sign-in. Check that Google is enabled for this project.');
        if (data.localId !== allowedUid) throw Error('Choose the Google account linked to your configured Firebase test user.');
        if (typeof data.idToken !== 'string' || !data.idToken || !Number.isFinite(Number(data.expiresIn)) || Number(data.expiresIn) <= 0) {
          throw Error('Firebase returned an incomplete Google sign-in response.');
        }
        session = { uid: data.localId, email: data.email, token: data.idToken, refreshToken: data.refreshToken,
          expiresAt: clock() + Number(data.expiresIn) * 1000 };
        persist();
        return status();
      } finally { signingIn = false; googleAbort = null; }
    },
    async signIn(email, password) {
      if (signingIn) throw Error('Sign-in is already in progress.');
      if (typeof email !== 'string' || email.length > 254 || !email.trim() ||
          typeof password !== 'string' || !password || password.length > 4096) {
        throw Error('Enter your email and password.');
      }
      const attempt = ++revision;
      signingIn = true;
      try {
        let response;
        try {
          response = await request('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(config.apiKey), {
            method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim(), password, returnSecureToken: true })
          });
        } catch {
          throw Error('Could not reach Firebase. Check your connection and try again.');
        }
        const data = await response.json().catch(() => ({}));
        if (attempt !== revision) throw Error('Sign-in canceled.');
        if (!response.ok) {
          const code = data.error?.message;
          if (code === 'OPERATION_NOT_ALLOWED') throw Error('Enable Email/Password in Firebase Authentication.');
          if (response.status === 429 || code === 'TOO_MANY_ATTEMPTS_TRY_LATER') throw Error('Too many sign-in attempts. Wait before trying again.');
          if (code === 'API_KEY_INVALID' || code?.includes('API key not valid')) throw Error('The Firebase project configuration needs checking.');
          throw Error('Sign-in failed. Check your email and password, and that the account is enabled.');
        }
        if (data.localId !== allowedUid) throw Error('This preview is restricted to the configured test account.');
        if (typeof data.idToken !== 'string' || !data.idToken ||
            !Number.isFinite(Number(data.expiresIn)) || Number(data.expiresIn) <= 0) {
          throw Error('Firebase returned an incomplete sign-in response. Try again.');
        }
        session = { uid: data.localId, email: data.email, token: data.idToken, refreshToken: data.refreshToken,
          expiresAt: clock() + Number(data.expiresIn) * 1000 };
        persist();
        return status();
      } finally {
        signingIn = false;
      }
    },
    async checkAccess() {
      if (!status().user) throw Error('Sign in before checking database access.');
      const response = await databaseRequest('/users/' + session.uid);
      if (response.ok || response.status === 404) return { connected: true };
      if (response.status === 401) {
        session = null;
        throw Error('Your session expired. Sign in again.');
      }
      if (response.status === 403) throw Error('Firestore denied access. Check the published rules and test account UID.');
      throw Error('Could not verify Firestore access. Try again shortly.');
    }
  };
}

module.exports = { createCloudAccount };
