'use strict';

let cloudAccountUser = null;
let cloudAccountMessage = '';
let cloudAccountBusy = false;
let cloudTaskSyncBusy = false;
let cloudTaskSyncMessage = '';
let cloudGooglePending = false;
let cloudPasswordReset = false;
let cloudResetEmail = '';

function cloudPasswordResetPanel() {
  return `<form id="cloud-password-reset-form" class="cloud-password-reset-form">
    <h3>Reset your password</h3>
    <p class="muted small">Enter your Wayfarer account email. Firebase will email you a link to choose a new password.</p>
    <label>Email<input name="email" type="email" autocomplete="email" maxlength="254" value="${escapeHtml(cloudResetEmail)}" required ${cloudAccountBusy ? 'disabled' : ''}></label>
    <div class="actions"><button class="primary" type="submit" ${cloudAccountBusy ? 'disabled' : ''}>${cloudAccountBusy ? 'Sending…' : 'Send reset link'}</button>
      <button type="button" data-cloud-account="back-to-sign-in" ${cloudAccountBusy ? 'disabled' : ''}>Back to sign in</button></div>
    <p class="muted small">For Google accounts, use Continue with Google and Google’s account recovery.</p>
  </form>`;
}

function cloudAccountPanel() {
  const busy = cloudAccountBusy || cloudTaskSyncBusy;
  const sync = state.cloudWorkspaceSync;
  return `<section class="card settings-section" aria-labelledby="cloud-account-heading">
    <div class="row between"><h2 id="cloud-account-heading">Cloud account</h2><span class="muted small">Test device ${escapeHtml(window.wayfarerCloudAccount.device)}</span></div>
    <p class="muted small">Workspace sync preview · Tasks, projects, recurring schedules, journals, habits, completion, XP, and focus history sync between test devices. Running focus and break timers appear across signed-in devices, with shared pause, resume, and end controls.</p>
    ${cloudAccountUser ? `<div class="settings-group row between settings-row"><div><h3>Signed in</h3>
      <p>${escapeHtml(cloudAccountUser.email)}</p></div><div class="actions">
      <button type="button" data-cloud-account="check" ${busy ? 'disabled' : ''}>Check database access</button>
      <button type="button" data-cloud-account="sign-out" ${busy ? 'disabled' : ''}>Sign out</button></div></div>
      <div class="settings-group"><div class="actions">
        <button type="button" data-cloud-task="sample" ${busy ? 'disabled' : ''}>Add sample task</button>
        <button type="button" data-cloud-task="sync" class="primary" ${busy ? 'disabled' : ''}>${cloudTaskSyncBusy ? 'Syncing…' : sync?.enabled ? 'Sync now' : 'Enable cloud sync'}</button>
      </div><p class="muted small">Enabling sync uploads records from this test profile to your Firebase account. Offline edits stay on this device until sync succeeds. Latest cloud write wins.</p>
      <p id="cloud-task-sync-status" role="status">${escapeHtml(cloudTaskSyncMessage || (sync?.enabled ? 'Cloud sync enabled. Changes sync every 30 seconds while signed in.' : 'Cloud sync is off.'))}</p></div>` : cloudPasswordReset ? cloudPasswordResetPanel() :
      `<form id="cloud-sign-in-form" class="cloud-sign-in-form">
      <label>Email<input name="email" type="email" autocomplete="username" maxlength="254" required ${cloudAccountBusy ? 'disabled' : ''}></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" maxlength="4096" required ${cloudAccountBusy ? 'disabled' : ''}></label>
      <div class="actions"><button class="primary" type="submit" ${cloudAccountBusy ? 'disabled' : ''}>${cloudAccountBusy ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" class="cloud-forgot-password" data-cloud-account="forgot-password" ${busy ? 'disabled' : ''}>Forgot password?</button></div>
      <p class="muted small">Sign in with the test account you created in Firebase. Sign-in is remembered securely on this device. Sessions renew automatically.</p>
    </form>
    <div class="settings-group"><button type="button" class="google-sign-in-button" data-cloud-account="google" ${busy ? 'disabled' : ''}>
      <svg aria-hidden="true" class="google-sign-in-icon" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.18v5.14h6.6c3.86-3.55 6.08-8.78 6.08-14.82Z"/><path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.6-5.14c-1.83 1.23-4.17 1.96-6.91 1.96-5.32 0-9.82-3.59-11.43-8.41H5.75v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.57 27.45a12 12 0 0 1 0-6.9v-5.3H5.75a20 20 0 0 0 0 17.5l6.82-5.3Z"/><path fill="#EA4335" d="M24 12.14c3 0 5.69 1.03 7.81 3.05l5.86-5.86A19.6 19.6 0 0 0 24 4 20 20 0 0 0 5.75 15.25l6.82 5.3C14.18 15.73 18.68 12.14 24 12.14Z"/></svg> Continue with Google</button>
      ${cloudGooglePending ? '<button type="button" data-cloud-google-cancel>Cancel Google sign-in</button>' : ''}
      <p class="muted small">Opens the Google sign-in page in your browser.</p>
    </div>`}
    <p id="cloud-account-status" role="status">${escapeHtml(cloudAccountMessage)}</p>
  </section>`;
}

async function runCloudAccount(action, email, password) {
  if (!window.wayfarerCloudAccount || cloudAccountBusy) return;
  cloudAccountBusy = true;
  cloudGooglePending = action === 'google';
  cloudAccountMessage = action === 'check' ? 'Checking database access…' : action === 'sign-out' ? 'Signing out…' :
    action === 'reset-password' ? 'Sending a reset link…' : action === 'google' ? 'Continue with Google in your browser, then return to Wayfarer.' : 'Signing in…';
  if (page === 'settings') render();
  try {
    const result = action === 'reset-password' ? await window.wayfarerCloudAccount.sendPasswordReset(email) : action === 'google' ? await window.wayfarerCloudAccount.signInGoogle() : action === 'check' ? await window.wayfarerCloudAccount.checkAccess() : action === 'sign-out' ?
      await window.wayfarerCloudAccount.signOut() : await window.wayfarerCloudAccount.signIn(email, password);
    if (result.error) {
      const current = await window.wayfarerCloudAccount.status();
      cloudAccountUser = current.user ?? null;
      cloudAccountMessage = result.error;
    } else {
      if (action !== 'check' && action !== 'reset-password') cloudAccountUser = result.user;
      cloudAccountMessage = action === 'reset-password' ? 'If an email/password account exists for this address, a reset link has been sent. Check your inbox and spam folder.' : action === 'check' ? 'Firestore access verified.' :
        action === 'sign-out' ? 'Signed out.' : 'Signed in successfully. You can now check database access.';
    }
  } catch {
    cloudAccountMessage = 'Could not complete this request. Try again.';
  } finally {
    password = '';
    cloudAccountBusy = false;
    cloudGooglePending = false;
    if (page === 'settings') render();
  }
}

async function runTaskSync() {
  if (!window.wayfarerCloudAccount || !cloudAccountUser || cloudAccountBusy || cloudTaskSyncBusy || restoringBackup) return;
  const workspace = state;
  const uid = cloudAccountUser.uid;
  const previousSync = state.cloudWorkspaceSync;
  if (previousSync && previousSync.uid !== uid) {
    cloudTaskSyncMessage = 'This test profile belongs to another account. Open a separate test profile.';
    cloudSyncRefresh();
    return;
  }
  if (!previousSync) state.cloudWorkspaceSync = { uid, enabled: true, acknowledged: {}, pending: {} };
  if (!save()) { state.cloudWorkspaceSync = previousSync; return; }
  const sync = state.cloudWorkspaceSync;
  const validScope = () => state === workspace && state.cloudWorkspaceSync === sync && cloudAccountUser?.uid === uid && !restoringBackup;
  cloudTaskSyncBusy = true;
  let remoteChanged = 0;
  cloudTaskSyncMessage = 'Syncing your workspace…';
  cloudSyncRefresh();
  try {
    if (!sync.legacyImported) {
      // Keep earlier standalone cloud tasks, without reviving records already
      // superseded (including tombstones) by workspace sync.
      const cloudIds = new Set();
      let token = ''; const seen = new Set();
      do {
        const result = await window.wayfarerCloudAccount.downloadWorkspace(token);
        if (!validScope()) return;
        if (result.error) throw Error(result.error);
        for (const r of result.records) if (r.kind === 'task') cloudIds.add(r.key);
        token = result.nextPageToken;
        if (token && seen.has(token)) throw Error('Cloud paging could not finish. Retry sync.');
        seen.add(token);
      } while (token);
      token = ''; seen.clear(); const legacy = [];
      do {
        const result = await window.wayfarerCloudAccount.downloadTasks(token);
        if (!validScope()) return;
        if (result.error) throw Error(result.error);
        legacy.push(...result.records);
        token = result.nextPageToken;
        if (token && seen.has(token)) throw Error('Cloud paging could not finish. Retry sync.');
        seen.add(token);
      } while (token);
      const localIds = new Set(state.quests.map(q => q.id));
      acceptTaskSync({ quests: state.quests, timer: state.timer, cloudTaskSync: { enabled: true, pending: {}, acknowledged: {} } },
        legacy.filter(r => !localIds.has(r.id) && !cloudIds.has(r.id)));
      sync.legacyImported = true;
      if (!save()) throw Error('Could not save imported tasks locally.');
    }
    captureWorkspaceSync(state, id);
    const queue = Object.values(sync.pending).map(record => structuredClone(record));
    for (let offset = 0; offset < queue.length; offset += 20) {
      const batch = queue.slice(offset, offset + 20);
      const result = await window.wayfarerCloudAccount.uploadWorkspace(batch);
      if (!validScope()) return;
      if (result.error) throw Error(result.error);
      for (const record of batch) {
        if (!result.uploaded.includes(record.operationId)) throw Error('A task was not acknowledged. Retry sync.');
        sync.acknowledged[record.id] = JSON.stringify({ id: record.id, kind: record.kind, key: record.key, data: record.data });
        if (sync.pending[record.id]?.operationId === record.operationId) delete sync.pending[record.id];
      }
      // Edits made while uploading form a new queued operation.
      captureWorkspaceSync(state, id);
      if (!save()) throw Error('Could not save sync progress locally.');
    }
    let token = '';
    let received = 0;
    const downloaded = [];
    const pageTokens = new Set();
    do {
      const result = await window.wayfarerCloudAccount.downloadWorkspace(token);
      if (!validScope()) return;
      if (result.error) throw Error(result.error);
      captureWorkspaceSync(state, id);
      downloaded.push(...result.records);
      token = result.nextPageToken;
      if (token && pageTokens.has(token)) throw Error('Cloud task paging could not finish. Retry sync.');
      pageTokens.add(token);
    } while (token);
    captureWorkspaceSync(state, id);
    received = acceptWorkspaceSync(state, downloaded);
    remoteChanged = received;
    sync.lastSynced = Date.now();
    if (!save()) throw Error('Could not save sync progress locally.');
    const pending = Object.keys(sync.pending).length;
    cloudTaskSyncMessage = pending ? `${pending} new change(s) queued for the next sync.` :
      `Workspace synced at ${appTimeFormatter().format(sync.lastSynced)}${received ? ' · ' + received + ' updated on this device' : ''}.`;
  } catch (error) {
    if (validScope()) {
      cloudTaskSyncMessage = error.message;
      const current = await window.wayfarerCloudAccount.status().catch(() => null);
      if (current && validScope()) cloudAccountUser = current.user ?? null;
    }
  } finally {
    cloudTaskSyncBusy = false;
    if (state === workspace && state.cloudWorkspaceSync === sync && !restoringBackup) {
      cloudSyncRefresh(remoteChanged > 0);
    }
  }
}

function cloudSyncRefresh(refreshContent = false) {
  if (page !== 'settings' && !refreshContent) return;
  // Background sync must not reset an unsaved form or interrupt journal typing.
  if (document.activeElement?.matches('input, textarea, select, [contenteditable="true"]') || document.querySelector('dialog[open]')) {
    const status = document.getElementById('cloud-task-sync-status');
    if (status) status.textContent = cloudTaskSyncMessage;
    return;
  }
  render();
}

document.addEventListener('submit', event => {
  if (event.target.id === 'cloud-password-reset-form') {
    event.preventDefault();
    cloudResetEmail = event.target.elements.email.value.trim();
    runCloudAccount('reset-password', cloudResetEmail);
    return;
  }
  if (event.target.id !== 'cloud-sign-in-form') return;
  event.preventDefault();
  const form = event.target;
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  form.elements.password.value = '';
  runCloudAccount('sign-in', email, password);
});

document.addEventListener('click', event => {
  if (event.target.closest('[data-cloud-google-cancel]')) {
    window.wayfarerCloudAccount?.signOut().catch(() => notify('Could not cancel sign-in. Close the browser sign-in tab and try again.'));
    return;
  }
  const action = event.target.closest('[data-cloud-account]')?.dataset.cloudAccount;
  if (action === 'forgot-password' && !cloudAccountBusy) {
    cloudResetEmail = document.querySelector('#cloud-sign-in-form')?.elements.email.value.trim() ?? '';
    cloudPasswordReset = true;
    cloudAccountMessage = '';
    render();
    return;
  }
  if (action === 'back-to-sign-in' && !cloudAccountBusy) {
    cloudPasswordReset = false;
    cloudAccountMessage = '';
    render();
    return;
  }
  if (action) runCloudAccount(action);
  const taskAction = event.target.closest('[data-cloud-task]')?.dataset.cloudTask;
  if (taskAction === 'sync') runTaskSync();
  if (taskAction === 'sample' && cloudAccountUser && !cloudAccountBusy && !cloudTaskSyncBusy) {
    state.quests.push({ id: id(), title: 'Cloud sync sample', description: 'Edit this task on either test device to try sync.',
      target: 25, focus: 0, completed: null, created: Date.now(), project: null });
    if (save()) { cloudTaskSyncMessage = 'Sample task added locally. Click Enable cloud sync or Sync now to upload.'; render(); }
  }
});

if (window.wayfarerCloudAccount) {
  document.title = 'Wayfarer Test — Device ' + window.wayfarerCloudAccount.device;
  window.addEventListener('online', () => { if (state.cloudWorkspaceSync?.enabled) runTaskSync(); });
  setInterval(() => { if (state.cloudWorkspaceSync?.enabled) runTaskSync(); }, 30000);
  window.wayfarerCloudAccount.status().then(result => {
    cloudAccountUser = result.user ?? null;
    page = 'settings';
    render();
    if (state.cloudWorkspaceSync?.enabled && cloudAccountUser) runTaskSync();
  }).catch(() => notify('Cloud account settings could not load. Reopen the test app.'));
}
