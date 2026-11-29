'use strict';

let cloudLiveBusy = false;
let cloudLiveApplying = false;
let cloudLiveReplayClick = false;
let cloudLiveRequested = false;
const cloudLiveEnabled = () => Boolean(window.wayfarerCloudAccount && state.cloudWorkspaceSync?.enabled && cloudAccountUser &&
  state.cloudWorkspaceSync.uid === cloudAccountUser.uid && !restoringBackup);

async function receiveLiveTimer(snapshot, workspace, uid) {
  if (state !== workspace || cloudAccountUser?.uid !== uid || restoringBackup) return;
  if (snapshot.error) throw Error(snapshot.error);
  const sleeping = state.cloudWorkspaceSync?.liveCommand;
  if (sleeping?.action === 'sleep' && snapshot.timer?.id === sleeping.sleepTimer.id && snapshot.version === sleeping.version) return;
  if (snapshot.timer?.quest && !state.quests.some(q => q.id === snapshot.timer.quest)) {
    await runTaskSync();
    if (state !== workspace || cloudAccountUser?.uid !== uid || !state.quests.some(q => q.id === snapshot.timer.quest)) return;
  }
  if (state.timer && !state.timer.shared) return;
  if (state.cloudWorkspaceSync.liveVersion === snapshot.version && (state.timer?.sharedVersion ?? null) === (snapshot.timer ? snapshot.version : null)) return;
  const previous = state.timer;
  cloudLiveApplying = true;
  try {
    applyLiveTimer(state, snapshot);
    if (snapshot.timer) { pendingBreak = null; if (snapshot.timer.quest) chosen = snapshot.timer.quest; }
    if (snapshot.ended?.mode === 'focus') pendingBreak = { workspace: state, created: snapshot.ended.at };
    save();
    syncFocusAudio(); syncPopup();
    if (page === 'camp') render();
    if (snapshot.ended && previous?.id === snapshot.ended.id && snapshot.ended.reason === 'complete') {
      recordNotification(previous.mode === 'focus' ? 'Focus session complete' : 'Break complete');
      save();
      if (state.settings.timerChime !== false) playTimerBell(state.settings.notificationBell).catch(console.warn);
      if (state.settings.timerAlerts !== false) window.wayfarerNotifications.show(previous.mode).catch(console.warn);
    }
  } finally { cloudLiveApplying = false; }
  // Fetch any intervals missed while this device was closed or disconnected.
  await runTaskSync();
}

async function syncLiveTimer() {
  if (!cloudLiveEnabled()) return;
  if (cloudLiveBusy || cloudLiveApplying) { cloudLiveRequested = true; return; }
  cloudLiveBusy = true;
  const workspace = state, uid = cloudAccountUser.uid;
  try {
    const pending = state.cloudWorkspaceSync.liveCommand;
    const snapshot = pending ? await window.wayfarerCloudAccount.commandLiveTimer(pending) : await window.wayfarerCloudAccount.getLiveTimer();
    if (snapshot.error) throw Error(snapshot.error);
    if (state !== workspace || cloudAccountUser?.uid !== uid || restoringBackup) return;
    if (pending) { delete state.cloudWorkspaceSync.liveCommand; save(); }
    await receiveLiveTimer(snapshot, workspace, uid);
    const timer = state.timer;
    const task = timer?.quest && byId(state.quests, timer.quest);
    const taskEnded = task && (task.completed || task.deletedAt);
    if (timer?.shared && (taskEnded || timer.started !== null && Date.now() >= timer.started + timer.remaining)) {
      const command = { action: taskEnded ? 'end' : 'expire', version: timer.sharedVersion, operationId: id(), issuedAt: Date.now() };
      const ended = await window.wayfarerCloudAccount.commandLiveTimer(command);
      if (ended.error) throw Error(ended.error);
      await receiveLiveTimer(ended, workspace, uid);
    }
  } catch (error) {
    if (state === workspace) state.cloudWorkspaceSync.liveError = error.message;
  } finally {
    cloudLiveBusy = false;
    if (cloudLiveRequested) { cloudLiveRequested = false; queueMicrotask(syncLiveTimer); }
  }
}

async function runSharedTimerAction(action, questId) {
  if (!cloudLiveEnabled()) { notify('Sign in and enable cloud sync to control the shared timer.'); return false; }
  if (state.cloudWorkspaceSync.liveCommand?.action === 'sleep') {
    await syncLiveTimer();
    if (state.cloudWorkspaceSync.liveCommand?.action === 'sleep') { notify('Reconnect to sync the sleep pause before resuming.'); return false; }
  }
  if (cloudLiveBusy) { notify('The shared timer is updating. Try again in a moment.'); return false; }
  cloudLiveBusy = true;
  const workspace = state, uid = cloudAccountUser.uid;
  try {
    const starting = action === 'focus' || action === 'rest';
    const task = starting && action === 'focus' ? byId(state.quests, questId) : null;
    if (starting && action === 'focus' && (!task || task.completed || task.deletedAt)) throw Error('Choose an unfinished task.');
    if (starting && state.timer && !state.timer.shared) throw Error('End the current local session before starting a shared session.');
    const current = await window.wayfarerCloudAccount.getLiveTimer();
    if (current.error) throw Error(current.error);
    if (state !== workspace || cloudAccountUser?.uid !== uid || restoringBackup) return false;
    // Never reinterpret a stale Pause/End click as a command for a new session.
    if (!starting && (!state.timer?.shared || current.version !== state.timer.sharedVersion)) {
      await receiveLiveTimer(current, workspace, uid);
      notify('The session changed on another device. The latest timer is now shown.'); return false;
    }
    if (starting && current.timer) {
      await receiveLiveTimer(current, workspace, uid); page = 'camp'; render();
      notify('Your shared session is already active.'); return false;
    }
    if (starting) {
      if (task) { commit(state, task, Date.now()); task.inProgress = true; }
      save();
      const waitingSince = Date.now();
      while (cloudTaskSyncBusy) {
        if (state !== workspace || cloudAccountUser?.uid !== uid || restoringBackup) return false;
        if (Date.now() - waitingSince > 30000) throw Error('Cloud sync is taking longer than usual. Try again shortly.');
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      await runTaskSync();
      if (state !== workspace || cloudAccountUser?.uid !== uid || restoringBackup) return false;
      if (task && state.cloudWorkspaceSync.pending[workspaceKey('task', task.id)]) throw Error('Reconnect and sync this task before starting shared focus.');
    }
    const command = { action: starting ? 'start' : action === 'stop' ? 'end' : action,
      version: current.version, operationId: id(), issuedAt: Date.now() };
    if (starting) Object.assign(command, { mode: action === 'focus' ? 'focus' : 'rest', quest: task?.id ?? null,
      project: task?.project ?? null, duration: state.settings[action === 'focus' ? 'focus' : 'rest'] * MINUTE });
    state.cloudWorkspaceSync.liveCommand = command; save();
    const snapshot = await window.wayfarerCloudAccount.commandLiveTimer(command);
    if (snapshot.error) throw Error(snapshot.error);
    if (state !== workspace || cloudAccountUser?.uid !== uid || restoringBackup) return false;
    delete state.cloudWorkspaceSync.liveCommand;
    await receiveLiveTimer(snapshot, workspace, uid);
    save();
    if (snapshot.conflict) { notify('Another device updated the timer first. The latest session is now shown.'); return false; }
    page = 'camp'; render();
    return true;
  } catch (error) { notify(error.message); return false; }
  finally {
    cloudLiveBusy = false;
    if (cloudLiveRequested) { cloudLiveRequested = false; queueMicrotask(syncLiveTimer); }
  }
}

document.addEventListener('click', event => {
  if (cloudLiveReplayClick) return;
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const completion = action === 'complete' && state.timer?.shared && state.timer.quest === button.dataset.id;
  if (!completion && !['focus', 'rest', 'pause', 'resume', 'stop'].includes(action)) return;
  if (!cloudLiveEnabled()) {
    if (state.timer?.shared) {
      event.preventDefault(); event.stopImmediatePropagation();
      notify('Sign in and reconnect to control the shared session.');
    }
    return;
  }
  if (['pause', 'resume', 'stop'].includes(action) && !state.timer?.shared) return;
  event.preventDefault(); event.stopImmediatePropagation();
  const taskId = button.dataset.id;
  runSharedTimerAction(completion ? 'stop' : action, taskId).then(done => {
    if (!done || !completion) return;
    // Re-enter the established completion flow after the shared interval is closed.
    cloudLiveReplayClick = true;
    try { const control = document.createElement('button'); control.dataset.action = 'complete'; control.dataset.id = taskId;
      document.body.append(control); control.click(); control.remove(); }
    finally { cloudLiveReplayClick = false; }
  });
}, true);

// React's sync controller listens for remote changes and schedules one expiry.
