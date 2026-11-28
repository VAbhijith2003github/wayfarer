const { contextBridge, ipcRenderer } = require('electron');
let latestTimerSnapshot;
ipcRenderer.on('timer:snapshot', (_, snapshot) => { latestTimerSnapshot = snapshot; });
contextBridge.exposeInMainWorld('wayfarerPower', {
  pending: () => ipcRenderer.invoke('power:pending'),
  acknowledge: id => ipcRenderer.send('power:ack', id),
  onSleepPause: callback => ipcRenderer.on('power:sleep-pause', (_, event) => callback(event))
});

if (process.argv.includes('--wayfarer-cloud-test')) {
  contextBridge.exposeInMainWorld('wayfarerCloudAccount', {
    device: process.argv.includes('--wayfarer-cloud-device=B') ? 'B' : 'A',
    status: () => ipcRenderer.invoke('cloud-account:status'),
    signIn: (email, password) => ipcRenderer.invoke('cloud-account:sign-in', email, password),
    sendPasswordReset: email => ipcRenderer.invoke('cloud-account:reset-password', email),
    signInGoogle: () => ipcRenderer.invoke('cloud-account:google'),
    signOut: () => ipcRenderer.invoke('cloud-account:sign-out'),
    checkAccess: () => ipcRenderer.invoke('cloud-account:check'),
    uploadTasks: records => ipcRenderer.invoke('cloud-account:upload-tasks', records),
    downloadTasks: token => ipcRenderer.invoke('cloud-account:download-tasks', token),
    uploadWorkspace: records => ipcRenderer.invoke('cloud-account:upload-workspace', records),
    downloadWorkspace: token => ipcRenderer.invoke('cloud-account:download-workspace', token),
    getLiveTimer: () => ipcRenderer.invoke('cloud-account:live-timer'),
    commandLiveTimer: command => ipcRenderer.invoke('cloud-account:live-timer-command', command),
    watch: force => ipcRenderer.invoke('cloud-account:watch', force),
    unwatch: () => ipcRenderer.invoke('cloud-account:unwatch'),
    onChange: callback => {
      const handler = (_, event) => callback(event);
      ipcRenderer.on('cloud-account:change', handler);
      return () => ipcRenderer.removeListener('cloud-account:change', handler);
    }
  });
}

contextBridge.exposeInMainWorld('wayfarerProgress', {
  load: () => ipcRenderer.sendSync('progress:load'),
  save: state => ipcRenderer.sendSync('progress:save', state),
  clear: () => ipcRenderer.sendSync('progress:reset'),
  openFolder: () => ipcRenderer.invoke('progress:folder'),
  backups: () => ipcRenderer.invoke('progress:backups'),
  snapshot: () => ipcRenderer.invoke('progress:snapshot'),
  exportBackup: () => ipcRenderer.invoke('progress:export'),
  chooseRestore: () => ipcRenderer.invoke('progress:choose-restore'),
  previewBackup: id => ipcRenderer.invoke('progress:preview-backup', id),
  restore: token => ipcRenderer.invoke('progress:restore', token)
});


contextBridge.exposeInMainWorld('wayfarerTimer', {
  update: (timer, reopen) => ipcRenderer.send('timer:update', timer, reopen),
  toggle: expected => ipcRenderer.send('timer:toggle', expected),
  onToggle: callback => ipcRenderer.on('timer:toggle-request', (_, expected) => callback(expected)),
  dismiss: () => ipcRenderer.send('timer:dismiss'),
  onVisibility: callback => ipcRenderer.on('timer:visibility', (_, visible) => callback(visible)),
  subscribe: callback => {
    const handler = (_, snapshot) => callback(snapshot);
    ipcRenderer.on('timer:snapshot', handler);
    if (latestTimerSnapshot !== undefined) callback(latestTimerSnapshot);
    return () => ipcRenderer.removeListener('timer:snapshot', handler);
  }
});


contextBridge.exposeInMainWorld('wayfarerNotifications', {
  show: (kind, value) => ipcRenderer.invoke('notifications:show', kind, value),
  onOpenCentre: callback => ipcRenderer.on('notifications:open-centre', () => callback()),
  onOpenOverview: callback => ipcRenderer.on('notifications:open-overview', () => callback())
});

contextBridge.exposeInMainWorld('wayfarerWindow', {
  trayState: state => ipcRenderer.send('tray:state', state),
  trayAlarm: (token, label) => ipcRenderer.send('tray:alarm', token, label),
  stopAlarmPopup: () => ipcRenderer.send('alarm-popup:stop'),
  onStopAlarm: callback => ipcRenderer.on('tray:stop-alarm', (_, token) => callback(token)),
  onOpenPopout: callback => ipcRenderer.on('tray:open-popout', () => callback()),
  control: action => ipcRenderer.send('window:control', action),
  onMaximized: callback => ipcRenderer.on('window:maximized', (_, maximized) => callback(maximized))
});
