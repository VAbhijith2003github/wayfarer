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

function cloudGoogleButton(busy) {
  return `<button type="button" class="google-sign-in-button cloud-google-button" data-cloud-account="google" ${busy ? 'disabled' : ''}><svg aria-hidden="true" class="google-sign-in-icon" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.18v5.14h6.6c3.86-3.55 6.08-8.78 6.08-14.82Z"/><path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.6-5.14c-1.83 1.23-4.17 1.96-6.91 1.96-5.32 0-9.82-3.59-11.43-8.41H5.75v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.57 27.45a12 12 0 0 1 0-6.9v-5.3H5.75a20 20 0 0 0 0 17.5l6.82-5.3Z"/><path fill="#EA4335" d="M24 12.14c3 0 5.69 1.03 7.81 3.05l5.86-5.86A19.6 19.6 0 0 0 24 4 20 20 0 0 0 5.75 15.25l6.82 5.3C14.18 15.73 18.68 12.14 24 12.14Z"/></svg>${cloudGooglePending ? 'Opening sign-in…' : 'Continue with Google'}</button>`;
}

function cloudAccountPanel() {
  const busy = cloudAccountBusy || cloudTaskSyncBusy;
  const sync = state.cloudWorkspaceSync;
  const auth = cloudAccountUser ? `<div class="cloud-identity"><span class="cloud-avatar" aria-hidden="true">${escapeHtml((cloudAccountUser.email || 'W')[0].toUpperCase())}</span><div><span class="cloud-caption">Signed in as</span><strong>${escapeHtml(cloudAccountUser.email)}</strong></div><button type="button" class="cloud-text-button" data-cloud-account="sign-out" ${busy ? 'disabled' : ''}>Sign out</button></div>
    <div class="cloud-sync-state"><span class="cloud-caption">Workspace sync</span><h3>${sync?.enabled ? 'Connected to your day' : 'Ready to connect'}</h3><p class="muted">${sync?.enabled ? 'Edits sync as you make them. Offline changes stay saved here until you reconnect.' : 'Enable sync to bring this workspace to your other devices.'}</p>
    <button type="button" data-cloud-task="sync" class="primary cloud-submit" ${busy ? 'disabled' : ''}>${cloudTaskSyncBusy ? 'Syncing…' : sync?.enabled ? 'Sync now' : 'Enable cloud sync'}</button>
    <p id="cloud-task-sync-status" class="cloud-inline-status" role="status">${escapeHtml(cloudTaskSyncMessage || (sync?.enabled ? 'Live updates are enabled.' : 'This workspace is currently local.'))}</p></div>
    <details class="cloud-connection-tools"><summary>Connection tools</summary><div class="actions"><button type="button" data-cloud-account="check" ${busy ? 'disabled' : ''}>Check connection</button><button type="button" data-cloud-task="sample" ${busy ? 'disabled' : ''}>Add sample task</button></div></details>` : cloudPasswordReset ? cloudPasswordResetPanel() : `<div class="cloud-auth-heading"><h3>Sign in to sync</h3><p class="muted">Use the same account on every device.</p></div>
    ${cloudGoogleButton(busy)}
    <div class="cloud-auth-divider"><span>or with email</span></div>
    <form id="cloud-sign-in-form" class="cloud-sign-in-form">
      <label>Email<input name="email" type="email" autocomplete="username" placeholder="you@example.com" maxlength="254" required ${busy ? 'disabled' : ''}></label>
      <div class="cloud-password-field"><div class="cloud-field-heading"><label for="cloud-password">Password</label><button type="button" class="cloud-text-button" data-cloud-account="forgot-password" ${busy ? 'disabled' : ''}>Forgot password?</button></div><input id="cloud-password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" maxlength="4096" required ${busy ? 'disabled' : ''}></div>
      <button class="primary cloud-submit" type="submit" ${busy ? 'disabled' : ''}>${cloudAccountBusy && !cloudGooglePending ? 'Signing in…' : 'Sign in'}</button>
    </form><p class="cloud-remembered muted">You’ll stay signed in on this device.</p>
    ${cloudGooglePending ? '<button type="button" class="cloud-text-button cloud-cancel" data-cloud-google-cancel>Cancel sign-in</button>' : ''}`;
  return `<section class="card settings-section cloud-account-card" aria-labelledby="cloud-account-heading">
    <div class="cloud-card-header"><h2 id="cloud-account-heading">Cloud account</h2><span class="cloud-preview-label">Private preview · Device ${escapeHtml(window.wayfarerCloudAccount.device)}</span></div>
    <div class="cloud-account-layout"><div class="cloud-summary"><span class="cloud-summary-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M7 18H6a4 4 0 0 1-.6-7.95 6.5 6.5 0 0 1 12.4-1.2A4.5 4.5 0 0 1 18 18h-1M12 12v9m-3-6 3-3 3 3"/></svg></span>
      <h3>Your workspace,<br>in step.</h3><p>Keep your plans, focus and progress together across your devices.</p>
      <ul class="cloud-feature-list"><li>Tasks &amp; daily planning</li><li>Journal &amp; habits</li><li>Focus sessions &amp; progress</li></ul>
      <p class="cloud-local-note">Your workspace stays saved on this device, even offline.</p></div>
      <div class="cloud-auth-panel">${auth}<p id="cloud-account-status" class="cloud-account-feedback" role="status" aria-live="polite" ${cloudAccountMessage ? '' : 'hidden'}>${escapeHtml(cloudAccountMessage)}</p></div></div>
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
        action === 'sign-out' ? 'Signed out.' : 'You’re signed in. Your workspace is ready to sync.';
    }
  } catch {
    cloudAccountMessage = 'Could not complete this request. Try again.';
  } finally {
    password = '';
    cloudAccountBusy = false;
    cloudGooglePending = false;
    window.dispatchEvent(new Event('wayfarer-state-saved'));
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
    // Incoming records are applied by the live React subscription, not a full download.
    const received = 0;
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
    return { error: error.message, code: /quota/i.test(error.message) ? 'quota' : 'connection' };
  } finally {
    cloudTaskSyncBusy = false;
    window.dispatchEvent(new Event('wayfarer-state-saved'));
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
  if (taskAction === 'sync') { window.dispatchEvent(new Event('wayfarer-sync-retry')); runTaskSync(); }
  if (taskAction === 'sample' && cloudAccountUser && !cloudAccountBusy && !cloudTaskSyncBusy) {
    state.quests.push({ id: id(), title: 'Cloud sync sample', description: 'Edit this task on either test device to try sync.',
      target: 25, focus: 0, completed: null, created: Date.now(), project: null });
    if (save()) { cloudTaskSyncMessage = 'Sample task added locally. Click Enable cloud sync or Sync now to upload.'; render(); }
  }
});

if (window.wayfarerCloudAccount) {
  document.title = 'Wayfarer Test — Device ' + window.wayfarerCloudAccount.device;
  window.wayfarerCloudAccount.status().then(result => {
    cloudAccountUser = result.user ?? null;
    page = 'settings';
    render();
    window.dispatchEvent(new Event('wayfarer-state-saved'));
  }).catch(() => notify('Cloud account settings could not load. Reopen the test app.'));
}
