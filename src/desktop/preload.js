const { contextBridge, ipcRenderer } = require('electron');
let latestTimerSnapshot;
ipcRenderer.on('timer:snapshot', (_, snapshot) => { latestTimerSnapshot = snapshot; });
contextBridge.exposeInMainWorld('wayfarerPower', {
  pending: () => ipcRenderer.invoke('power:pending'),
  acknowledge: id => ipcRenderer.send('power:ack', id),
  onSleepPause: callback => ipcRenderer.on('power:sleep-pause', (_, event) => callback(event))
});

if (!__WAYFARER_LOCAL_ONLY__ && (process.argv.includes('--wayfarer-cloud') || process.argv.includes('--wayfarer-cloud-test'))) {
  const cloudInvoke = async (...args) => {
    const result = await ipcRenderer.invoke('cloud-host', ...args);
    if (result.error) throw Object.assign(Error(result.error), { code: result.code });
    return result.value;
  };
  contextBridge.exposeInMainWorld('wayfarerCloudHost', {
    preview: process.argv.includes('--wayfarer-cloud-test'),
    device: process.argv.includes('--wayfarer-cloud-test') ? (process.argv.includes('--wayfarer-cloud-device=B') ? 'B' : 'A') : 'This device',
    credentials: (...args) => cloudInvoke('credentials', ...args),
    allowance: (...args) => cloudInvoke('allowance', ...args),
    google: () => cloudInvoke('google'),
    cancelGoogle: () => cloudInvoke('cancel-google')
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
  onCloseRequest: callback => ipcRenderer.on('unsaved:close-request', () => callback()),
  confirmClose: allowed => ipcRenderer.send('unsaved:close-result', allowed),
  trayState: state => ipcRenderer.send('tray:state', state),
  trayAlarm: (token, label) => ipcRenderer.send('tray:alarm', token, label),
  stopAlarmPopup: () => ipcRenderer.send('alarm-popup:stop'),
  onStopAlarm: callback => ipcRenderer.on('tray:stop-alarm', (_, token) => callback(token)),
  onOpenPopout: callback => ipcRenderer.on('tray:open-popout', () => callback()),
  control: action => ipcRenderer.send('window:control', action),
  onMaximized: callback => ipcRenderer.on('window:maximized', (_, maximized) => callback(maximized))
});
