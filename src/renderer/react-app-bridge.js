'use strict';

// Keep domain rules and the on-disk format intact during the React migration.
// Components consume state transitions; they never modify personal save files.
if (window.wayfarerCloudAccount) {
  const bridge = {
    snapshot: () => ({ workspace: state, uid: cloudAccountUser?.uid ?? null,
      enabled: Boolean(state.cloudWorkspaceSync?.enabled && state.cloudWorkspaceSync.uid === cloudAccountUser?.uid), restoring: restoringBackup,
      pending: Object.values(state.cloudWorkspaceSync?.pending ?? {}).map(r => r.operationId).sort().join(','),
      busy: cloudTaskSyncBusy || cloudAccountBusy, online: navigator.onLine,
      liveCommand: state.cloudWorkspaceSync?.liveCommand?.operationId ?? null,
      timerVersion: state.timer?.sharedVersion ?? null,
      taskEnded: Boolean(state.timer?.shared && state.timer.quest && state.quests.some(q => q.id === state.timer.quest && (q.completed || q.deletedAt))),
      deadline: state.timer?.shared && state.timer.started !== null ? state.timer.started + state.timer.remaining : null }),
    upload: runTaskSync,
    timerChanged: syncLiveTimer,
    report: message => { cloudTaskSyncMessage = message; cloudSyncRefresh(); },
    connection: status => {
      const messages = { live: 'Up to date. Changes sync automatically.', pending: 'Saved on this device. Waiting for cloud confirmation…', offline: 'Using saved data. Changes will sync when connected.' };
      if (messages[status]) { cloudTaskSyncMessage = messages[status]; cloudSyncRefresh(); }
    },
    failed: records => {
      if (!state.cloudWorkspaceSync || state.cloudWorkspaceSync.uid !== cloudAccountUser?.uid) return;
      for (const record of records) state.cloudWorkspaceSync.pending[record.id] ??= record;
      save();
    },
    apply: (records, workspace) => {
      if (state !== workspace || restoringBackup || !state.cloudWorkspaceSync?.enabled || state.cloudWorkspaceSync.uid !== cloudAccountUser?.uid) return records.map(record => record.id);
      if (cloudTaskSyncBusy) return records.map(record => record.id);
      captureWorkspaceSync(state, id);
      const deferred = records.filter(record => record.kind === 'task' && state.timer?.quest === record.key &&
        !Object.hasOwn(state.cloudWorkspaceSync.pending, record.id)).map(record => record.id);
      const changed = acceptWorkspaceSync(state, records);
      if (changed) { save(); cloudSyncRefresh(true); }
      return deferred;
    }
  };
  window.wayfarerReact.startSync(bridge);
}
