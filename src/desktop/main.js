const { app, BrowserWindow, ipcMain, screen, shell, dialog, Notification, Tray, Menu, nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createStore } = require('./storage/store');
const { initialState } = require('../domain/game');

let mainWindow;
let hostedSignIn = null;
// Windows shortcuts and taskbar metadata need a real file outside the ASAR.
const appIcon = app.isPackaged
  ? path.join(process.resourcesPath, 'wayfarer-diamond-tick.ico')
  : path.join(__dirname, 'assets/icons/wayfarer-diamond-tick.ico');
const customProfile = app.commandLine.getSwitchValue('user-data-dir');
const microsoftStore = process.platform === 'win32' && process.windowsStore === true;
const cloudTest = Boolean(customProfile) && app.commandLine.hasSwitch('wayfarer-cloud-test');
const onboardingPreview = Boolean(customProfile) && app.commandLine.hasSwitch('wayfarer-onboarding-preview');
const cloudEnabled = !__WAYFARER_LOCAL_ONLY__ && (!customProfile || cloudTest);
const cloudScheme = cloudTest ? 'wayfarer-test' : 'wayfarer';
const cloudTestDevice = app.commandLine.getSwitchValue('wayfarer-cloud-device') === 'B' ? 'B' : 'A';
const workspacePath = app.getPath('userData');
app.setName('Wayfarer');
app.setPath('userData', workspacePath);
const notificationAppId = customProfile ? 'Wayfarer.Desktop.Test' : 'Wayfarer.Personal';
const notificationActivator = process.platform === 'win32' && typeof app.setToastActivatorCLSID === 'function'
  ? (customProfile ? '{A8B7C949-AD10-4BA8-97DF-2C7B8B21B10C}' : '{F747D5D8-7DA2-45B2-A0F1-F4C705B7529A}') : null;
if (process.platform === 'win32') {
  // An MSIX already declares its taskbar identity and icon in the package manifest.
  // Giving it the unpackaged app ID disconnects its window from that identity.
  if (!microsoftStore) {
    app.setAppUserModelId(notificationAppId);
    if (notificationActivator) app.setToastActivatorCLSID(notificationActivator);
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_, argumentsList) => {
    const authUrl = argumentsList.find(argument => argument.startsWith(cloudScheme + '://auth/complete'));
    if (authUrl) hostedSignIn?.handleUrl(authUrl);
    const window = mainWindow;
    if (window && !window.isDestroyed()) {
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
    }
  });

  app.whenReady().then(() => {
    const directory = path.join(app.getPath('userData'), 'Progress');
    const store = createStore(directory);
    let registeredStartup;
    function syncWindowsStartup(state) {
      // Test profiles must never register their Electron executable at login.
      if (process.platform !== 'win32' || customProfile || process.defaultApp) return;
      const enabled = state?.settings?.startInTray === true;
      if (registeredStartup === enabled) return;
      app.setLoginItemSettings({ name: 'Wayfarer', openAtLogin: enabled, enabled, path: process.execPath, args: ['--startup'] });
      registeredStartup = enabled;
    }
    if (!__WAYFARER_LOCAL_ONLY__ && cloudEnabled) {
      const cloudConfig = require('../config/firebase-config.json');
      const storage = require('./cloud/cloud-session-store').createCloudSessionStore(app.getPath('userData'), require('electron').safeStorage,
        'firebase-' + cloudConfig.projectId + '.bin');
      const credentials = storage.load() ?? {};
      const { createCloudSafety, withCloudAllowance } = require('./cloud/cloud-safety');
      const safety = createCloudSafety({
        directory: path.join(app.getPath('appData'), 'WayfarerCloudSafety'), projectId: cloudConfig.projectId
      });
      let googleAbort;
      hostedSignIn = require('./cloud/hosted-sign-in').createHostedSignIn({ baseUrl: cloudConfig.hostedAuthUrl, scheme: cloudScheme, openBrowser: url => shell.openExternal(url) });
      const protocolArguments = cloudTest ? ['--user-data-dir=' + customProfile, '--wayfarer-cloud-test', '--wayfarer-cloud-device=' + cloudTestDevice] : [];
      if (process.defaultApp && process.argv[1]) protocolArguments.unshift(path.resolve(process.argv[1]));
      app.setAsDefaultProtocolClient(cloudScheme, process.execPath, protocolArguments);
      ipcMain.handle('cloud-host', async (event, method, ...args) => {
        if (event.sender !== mainWindow?.webContents || event.senderFrame !== mainWindow.webContents.mainFrame) return { error: 'Open account settings in the main window.' };
        try {
          let value;
          if (method === 'google') {
            if (googleAbort) throw Error('Sign-in is already in progress.');
            googleAbort = new AbortController();
            try { value = await hostedSignIn.signIn(googleAbort.signal); }
            finally {
              googleAbort = null;
              if (mainWindow && !mainWindow.isDestroyed()) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus(); }
            }
          } else if (method === 'cancel-google') { googleAbort?.abort(); value = true; }
          else if (method === 'credentials') {
            const [action, key, entry] = args;
            if (action === 'available') value = storage.available();
            else {
              if (typeof key !== 'string' || !key.startsWith('firebase:') || key.length > 1024) throw Error('Invalid credential key.');
              if (action === 'get') value = credentials[key] ?? null;
              else if (action === 'set' || action === 'remove') {
                if (action === 'set' && JSON.stringify(entry).length > 65536) throw Error('Invalid credential entry.');
                if (action === 'remove') delete credentials[key]; else credentials[key] = entry;
                storage.save(credentials); value = true;
              } else throw Error('Invalid credential operation.');
            }
          } else if (method === 'allowance' && ['check', 'reserve', 'refund', 'quota'].includes(args[0])) {
            const [action, ...values] = args; value = await withCloudAllowance(safety, action, ...values);
          } else throw Error('Unknown cloud operation.');
          return { value };
        } catch (error) { return { error: error.message, code: error.code === 'quota' ? 'quota' : 'connection' }; }
      });
      app.once('before-quit', () => googleAbort?.abort());
    }
    const powerPause = require('./power/power-pause').createPowerPause({ directory: app.getPath('userData') });
    ipcMain.handle('power:pending', event => event.sender === mainWindow?.webContents ? powerPause.pending() : null);
    ipcMain.on('power:ack', (event, id) => { if (event.sender === mainWindow?.webContents) powerPause.acknowledge(id); });
    let backupPreview = null;
    let progressWritesBlocked = false;
    ipcMain.on('progress:load', event => {
      if (event.sender !== mainWindow?.webContents) {
        event.returnValue = { error: 'Progress is only available from the main window.' };
        return;
      }
      try {
        const saved = store.load();
        try { syncWindowsStartup(saved.state); } catch (error) { console.warn('Could not update Windows startup registration:', error.message); }
        if (saved.state) powerPause.protect(saved.state);
        event.returnValue = { ...saved, path: store.primary };
      } catch (error) {
        event.returnValue = { error: error.message, path: store.primary };
      }
    });
    ipcMain.on('progress:save', (event, state) => {
      try {
        if (progressWritesBlocked || event.sender !== mainWindow?.webContents) throw Error('Save unavailable');
        store.save(powerPause.protect(state));
        syncWindowsStartup(state);
        event.returnValue = true;
      } catch {
        event.returnValue = false;
      }
    });
    ipcMain.on('progress:reset', event => {
      if (event.sender !== mainWindow?.webContents) {
        event.returnValue = { error: 'Reset is only available from the main window.' };
        return;
      }
      try {
        backupPreview = null;
        event.returnValue = { state: store.reset(initialState()) };
      } catch (error) {
        event.returnValue = error.resetCommitted
          ? { state: initialState(), warning: 'Your camp was reset. Save-file cleanup will retry when Wayfarer reopens.' }
          : { error: 'Could not clear the save. Check the Progress folder and try again.' };
      }
    });
    ipcMain.handle('progress:folder', async event => {
      if (event.sender !== mainWindow?.webContents) return 'The save folder is only available from the main window.';
      fs.mkdirSync(directory, { recursive: true });
      return shell.openPath(directory);
    });

    const backupHandler=(channel,handler)=>ipcMain.handle(channel,async(event,...args)=>{
      if(event.sender!==mainWindow?.webContents)return {error:'Backups are available from the main window.'};
      try{return await handler(...args)}catch(error){return {error:error.message}}
    });
    const previewBackup=result=>{
      const token=crypto.randomUUID();backupPreview={...result,token,expires:Date.now()+10*60*1000};
      return {token,name:result.name,summary:result.summary};
    };
    backupHandler('progress:backups',()=>({backups:store.listSnapshots()}));
    backupHandler('progress:snapshot',()=>({id:store.snapshot()}));
    backupHandler('progress:export',async()=>{
      const result=await dialog.showSaveDialog(mainWindow,{title:'Export Wayfarer backup',defaultPath:'Wayfarer-backup-'+new Date().toISOString().slice(0,10)+'.json',filters:[{name:'Wayfarer backup',extensions:['json']}]});
      if(result.canceled||!result.filePath)return {canceled:true};store.exportFile(result.filePath);return {saved:true};
    });
    backupHandler('progress:choose-restore',async()=>{
      const result=await dialog.showOpenDialog(mainWindow,{title:'Choose Wayfarer backup',properties:['openFile'],filters:[{name:'Wayfarer backup',extensions:['json']}]});
      if(result.canceled||!result.filePaths[0])return {canceled:true};return previewBackup(store.previewFile(result.filePaths[0]));
    });
    backupHandler('progress:preview-backup',id=>previewBackup(store.previewSnapshot(id)));
    backupHandler('progress:restore',token=>{
      if(!backupPreview||token!==backupPreview.token||Date.now()>backupPreview.expires)throw Error('This preview expired. Choose the backup again.');
      const next=backupPreview.state;backupPreview=null;
      try{return {state:store.restore(next)}}catch(error){
        if(!error.restoreCommitted)throw error;
        try{return {state:store.load().state,warning:'The restore was recovered after a save-file interruption.'}}
        catch{progressWritesBlocked=true;return {error:'Restore cleanup could not finish. Close and reopen Wayfarer to retry safely.',requiresReload:true}}
      }
    });
    let startHidden = false;
    try {
      startHidden = app.commandLine.hasSwitch('startup') && store.load().state?.settings?.startInTray === true;
    } catch { /* Let the main window report a save error. */ }
    let tray;
    let trayTimer = null;
    let alarmToken = null;
    let alarmPopup;
    let unread = 0;
    let keepInTray = true;
    let quitting = false;
    let toldAboutTray = false;
    let releaseUpdater = null;
    let releaseReady = false;
    const window = mainWindow = new BrowserWindow({
      width: 1300, height: 880, minWidth: 780, minHeight: 620,
      title: 'Wayfarer', backgroundColor: '#edf0f6', autoHideMenuBar: true, icon: appIcon,
      show: false, titleBarStyle: 'hidden',
      webPreferences: {
        additionalArguments: cloudEnabled ? ['--wayfarer-cloud', ...(cloudTest ? ['--wayfarer-cloud-test', '--wayfarer-cloud-device=' + cloudTestDevice] : [])] : [],
        preload: path.join(__dirname, 'preload.js'),
        sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false
      }
    });
    if (process.platform === 'win32' && !microsoftStore) window.setAppDetails({ appId: notificationAppId, appIconPath: appIcon, appIconIndex: 0 });
    window.removeMenu();
    const contents = window.webContents;
    let closing = false;
    const windowAvailable = () => !closing && !window.isDestroyed() && !contents.isDestroyed();
    const sendToWindow = (channel, ...args) => {
      if (windowAvailable()) contents.send(channel, ...args);
    };

    function revealWindow(channel) {
      if (!windowAvailable()) return;
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
      if (channel) sendToWindow(channel);
    }

    function stopRingingAlarm(token) {
      if (!token || token !== alarmToken) return;
      alarmToken = null;
      alarmPopup?.destroy();
      sendToWindow('tray:stop-alarm', token);
      updateTray();
    }

    function updateTrayTooltip() {
      if (!tray) return;
      const left = trayTimer ? Math.max(0, Math.ceil((trayTimer.remaining -
        (trayTimer.started === null ? 0 : Math.max(0, Date.now() - trayTimer.started))) / 1000)) : 0;
      const clock = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      tray.setToolTip(alarmToken ? 'Wayfarer · Alarm ringing' : trayTimer?.breakReady ? 'Wayfarer · Ready for a break' : trayTimer ?
        'Wayfarer · ' + clock + (trayTimer.started === null ? ' paused' : ' remaining') : 'Wayfarer');
    }

    function updateTray() {
      if (!tray) return;
      updateTrayTooltip();
      const timer = trayTimer;
      const token = alarmToken;
      tray.setContextMenu(Menu.buildFromTemplate([
        { label: 'Open Wayfarer', click: () => revealWindow() },
        ...(releaseReady ? [{ label: 'Update ready · installs when you quit', enabled: false }] : []),
        { label: 'Today’s Plan', click: () => revealWindow('notifications:open-overview') },
        { label: unread ? 'Notifications (' + unread + ' unread)' : 'Notifications', click: () => revealWindow('notifications:open-centre') },
        { type: 'separator' },
        ...(token ? [{ label: 'Stop Alarm', click: () => stopRingingAlarm(token) }] : []),
        { label: timer?.breakReady ? 'Start Break' : timer?.started === null ? 'Resume Timer' : 'Pause Timer', enabled: Boolean(timer), click: () => {
          if (timer) sendToWindow('timer:toggle-request', timer);
        } },
        { label: 'Open Pop-out Timer', enabled: Boolean(timer), click: () => sendToWindow('tray:open-popout') },
        { type: 'separator' },
        { label: 'Quit Wayfarer', click: () => app.quit() }
      ]));
    }

    if (process.platform === 'win32') {
      try {
        const icon = nativeImage.createFromPath(appIcon);
        if (!icon.isEmpty()) {
          tray = new Tray(icon);
          tray.on('double-click', () => revealWindow());
          updateTray();
        }
      } catch (error) {
        console.warn('Could not create Wayfarer tray icon:', error.message);
      }
    }
    const tooltipTimer = setInterval(updateTrayTooltip, 1000);
    tooltipTimer.unref();
    ipcMain.on('tray:state', (event, data) => {
      if (!windowAvailable() || event.sender !== contents) return;
      trayTimer = data.timer;
      unread = data.unread;
      keepInTray = data.keepInTray !== false;
      updateTray();
    });
    ipcMain.on('alarm-popup:stop', event => {
      if (event.sender === alarmPopup?.webContents) stopRingingAlarm(alarmToken);
    });
    ipcMain.on('tray:alarm', (event, token, label) => {
      if (!windowAvailable() || event.sender !== contents) return;
      alarmToken = typeof token === 'string' ? token : null;
      alarmPopup?.destroy();
      if (alarmToken && label) {
        const popup = alarmPopup = new BrowserWindow({ width: 360, height: 190, show: false, alwaysOnTop: true,
          autoHideMenuBar: true, resizable: false, skipTaskbar: true, title: 'Wayfarer Alarm', icon: appIcon,
          webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true } });
        popup.on('closed', () => { if (alarmPopup === popup) alarmPopup = null; });
        popup.on('close', event => { event.preventDefault(); stopRingingAlarm(token); });
        popup.once('ready-to-show', () => { if (alarmPopup === popup) popup.show(); });
        popup.loadFile(path.join(__dirname, 'renderer/alarm-popup.html'), { query: { label: String(label).slice(0, 100) } })
          .catch(() => { if (!popup.isDestroyed()) popup.destroy(); });
      }
      updateTray();
    });
    window.once('ready-to-show', () => {
      if (!startHidden || !tray) window.show();
    });
    if (app.isPackaged && process.platform === 'win32' && !microsoftStore && !customProfile) {
      releaseUpdater = require('electron-updater').autoUpdater;
      releaseUpdater.autoDownload = true;
      releaseUpdater.autoInstallOnAppQuit = false;
      releaseUpdater.on('update-downloaded', info => {
        releaseReady = true;
        updateTray();
        try {
          if (Notification.isSupported()) new Notification({
            title: 'Wayfarer update ready',
            body: `Version ${info.version} will install when you quit Wayfarer.`
          }).show();
        } catch (error) { console.warn('Could not show update notice:', error.message); }
      });
      releaseUpdater.on('error', error => console.warn('Wayfarer update failed:', error.message));
      const checkForUpdate = () => {
        if (!releaseReady) releaseUpdater.checkForUpdates().catch(error => console.warn('Could not check for Wayfarer updates:', error.message));
      };
      setTimeout(checkForUpdate, 30000).unref();
      setInterval(checkForUpdate, 6 * 60 * 60 * 1000).unref();
    }
    app.on('before-quit', () => { quitting = true; });

    const notifications = new Map();
    let notificationShortcutReady = false;
    function ensureNotificationShortcut() {
      if (microsoftStore) return true; // The package's Start entry supplies its identity.
      if (process.platform !== 'win32' || notificationShortcutReady) return true;
      const programs = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
      const shortcut = path.join(programs, customProfile ? 'Wayfarer Test.lnk' : 'Wayfarer.lnk');
      try {
        fs.mkdirSync(programs, { recursive: true });
        const args = [process.defaultApp ? '"' + app.getAppPath() + '"' : '',
          customProfile ? '--user-data-dir="' + customProfile + '"' : '',
          cloudTest ? '--wayfarer-cloud-test --wayfarer-cloud-device=' + cloudTestDevice : ''].filter(Boolean).join(' ');
        notificationShortcutReady = shell.writeShortcutLink(shortcut, 'create', {
          target: process.execPath, args, description: 'Wayfarer', icon: appIcon, iconIndex: 0,
          appUserModelId: notificationAppId,
          ...(notificationActivator ? { toastActivatorClsid: notificationActivator } : {})
        });
      } catch (error) {
        console.warn('Could not register Wayfarer notifications:', error.message);
      }
      return notificationShortcutReady;
    }

    if (Notification.isSupported()) ensureNotificationShortcut();

    ipcMain.handle('notifications:show', (event, kind, value) => {
      if (!windowAvailable() || event.sender !== contents || !['focus', 'rest', 'plan', 'task', 'clock'].includes(kind)) return false;
      if (kind === 'plan' && (!Number.isSafeInteger(value) || value < 1)) return false;
      if ((kind === 'task' || kind === 'clock') && (typeof value !== 'string' || !value || value.length > 100)) return false;
      if (!Notification.isSupported() || !ensureNotificationShortcut()) return false;
      const content = kind === 'clock' ? { title: value, body: 'Wayfarer Clock' } : kind === 'task' ? { title: 'Task reminder', body: value } : kind === 'plan' ? {
        title: 'Today’s Plan', body: value === 1 ? 'You have 1 unfinished task today.' : 'You have ' + value + ' unfinished tasks today.'
      } : kind === 'focus' ? { title: 'Focus session complete', body: 'Take a break or begin another session.' } :
        { title: 'Break complete', body: 'Your focus timer is ready when you are.' };
      const token = kind === 'clock' && value === 'Alarm' ? alarmToken : null;
      const notification = new Notification({ ...content, silent: true, icon: appIcon,
        ...(token && process.platform === 'win32' ? { actions: [{ type: 'button', text: 'Stop Alarm' }] } : {})
      });
      if (token) notification.on('action', (details, actionIndex) => {
        if ((details?.actionIndex ?? actionIndex) === 0) stopRingingAlarm(token);
      });
      const group = kind === 'clock' ? Symbol('clock') : kind === 'task' ? Symbol('task') : kind === 'plan' ? 'plan' : 'timer';
      notifications.get(group)?.close();
      notifications.set(group, notification);
      const release = () => {
        if (notifications.get(group) === notification) notifications.delete(group);
      };
      notification.once('close', release);
      notification.once('failed', (_, error) => {
        release();
        console.warn('Windows notification failed:', error);
      });
      notification.once('click', () => {
        release();
        if (!windowAvailable()) return;
        if (window.isMinimized()) window.restore();
        window.show();
        window.focus();
        sendToWindow(kind === 'task' || kind === 'clock' ? 'notifications:open-centre' : 'notifications:open-overview');
      });
      return new Promise(resolve => {
        const finish = shown => {
          clearTimeout(timeout);
          resolve(shown);
        };
        const timeout = setTimeout(() => {
          release();
          if (!closing) notification.close();
          finish(false);
        }, 5000);
        notification.once('show', () => finish(true));
        notification.once('failed', () => finish(false));
        try {
          notification.show();
        } catch (error) {
          release();
          finish(false);
          console.warn('Could not show Wayfarer notification:', error.message);
        }
      });
    });

    const publishWindowState = () => {
      sendToWindow('window:maximized', window.isMaximized());
    };
    window.on('maximize', publishWindowState);
    window.on('unmaximize', publishWindowState);
    contents.on('did-finish-load', publishWindowState);
    ipcMain.on('window:control', (event, action) => {
      if (!windowAvailable() || event.sender !== contents) return;
      if (action === 'minimize') window.minimize();
      if (action === 'maximize') {
        if (window.isMaximized()) window.unmaximize();
        else window.maximize();
      }
      if (action === 'close') window.close();
    });
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', event => event.preventDefault());
    let floatingWindow;
    let popupReady = false;
    let snapshot;
    let dismissed = false;
    let htmlFullscreen = false;
    const publishPopupVisibility = visible => {
      if (windowAvailable()) contents.send('timer:visibility', visible);
    };
    const showPopup = () => {
      const popup = floatingWindow;
      if (!windowAvailable() || !popupReady || !popup || popup.isDestroyed() ||
          !snapshot || dismissed || htmlFullscreen) return;
      popup.webContents.send('timer:snapshot', snapshot);
      if (!popup.isVisible()) popup.showInactive();
    };
    window.on('enter-html-full-screen', () => {
      htmlFullscreen = true;
      floatingWindow?.hide();
    });
    window.on('leave-html-full-screen', () => {
      htmlFullscreen = false;
      showPopup();
    });
    ipcMain.on('timer:update', (event, timer, reopen) => {
      if (!windowAvailable() || event.sender !== contents) return;
      snapshot = timer;
      if (!timer) {
        dismissed = false;
        floatingWindow?.hide();
        return;
      }
      if (reopen) {
        // Rebuild a hidden pop-out so Windows gets a fresh surface on explicit reopen.
        if (floatingWindow && !floatingWindow.isVisible()) floatingWindow.destroy();
        dismissed = false;
      }
      if (dismissed) return;
      if (!floatingWindow) {
        const { x, y, width } = screen.getDisplayMatching(window.getBounds()).workArea;
        const popup = floatingWindow = new BrowserWindow({
          title: 'Wayfarer Timer', x: x + width - 166, y: y + 18, width: 148, height: 52, minWidth: 126, minHeight: 44,
          show: false, frame: false, alwaysOnTop: true, skipTaskbar: true, resizable: true, maximizable: false,
          backgroundColor: '#283a47', icon: appIcon,
          webPreferences: {
            preload: path.join(__dirname, 'preload.js'), sandbox: true, backgroundThrottling: false
          }
        });
        popupReady = false;
        const firstPaint = new Promise(resolve => popup.once('ready-to-show', resolve));
        popup.on('show', () => publishPopupVisibility(true));
        popup.on('hide', () => publishPopupVisibility(false));
        popup.on('closed', () => {
          if (floatingWindow !== popup) return;
          floatingWindow = null;
          popupReady = false;
          dismissed = Boolean(snapshot);
          publishPopupVisibility(false);
        });
        popup.webContents.on('render-process-gone', () => {
          if (!popup.isDestroyed()) popup.destroy();
        });
        Promise.all([firstPaint, popup.loadFile(path.join(__dirname, 'renderer/timer.html'))]).then(() => {
          if (floatingWindow !== popup || popup.isDestroyed()) return;
          popupReady = true;
          showPopup();
        }).catch(error => {
          if (!windowAvailable() || popup.isDestroyed()) return;
          console.warn('Could not open timer window:', error.message);
          popup.destroy();
        });
      } else {
        showPopup();
      }
    });
    ipcMain.on('timer:toggle', (event, expected) => {
      if (!windowAvailable() || !floatingWindow || floatingWindow.isDestroyed() || event.sender !== floatingWindow.webContents || !snapshot) return;
      if (expected?.started !== snapshot.started || expected?.created !== snapshot.created ||
          Boolean(expected?.breakReady) !== Boolean(snapshot.breakReady)) return;
      sendToWindow('timer:toggle-request', expected);
    });
    ipcMain.on('timer:dismiss', event => {
      if (!windowAvailable() || !floatingWindow || floatingWindow.isDestroyed() ||
          (event.sender !== floatingWindow.webContents && event.sender !== contents)) return;
      dismissed = true;
      floatingWindow.hide();
    });
    const prepareToClose = () => {
      if (closing) return;
      closing = true;
      snapshot = null;
      const popup = floatingWindow;
      if (popup && !popup.isDestroyed()) popup.destroy();
      for (const notification of [...notifications.values()]) notification.close();
      notifications.clear();
      alarmPopup?.destroy();
      clearInterval(tooltipTimer);
      tray?.destroy();
      tray = null;
    };
    let closeApproved = false, closeRequested = false;
    ipcMain.on('unsaved:close-result', (event, allowed) => {
      if (event.sender !== contents || !closeRequested) return;
      closeRequested = false;
      if (!allowed) { quitting = false; return; }
      closeApproved = true;
      if ((quitting || !keepInTray) && releaseReady && releaseUpdater) {
        quitting = true;
        releaseReady = false;
        try { releaseUpdater.quitAndInstall(true, false); return; }
        catch (error) { console.warn('Could not install Wayfarer update:', error.message); }
      }
      if (quitting) app.quit(); else window.close();
    });
    window.on('close', event => {
      if (!closeApproved && !closing) {
        event.preventDefault();
        if (!closeRequested) { closeRequested = true; window.show(); sendToWindow('unsaved:close-request'); }
        return;
      }
      closeApproved = false;
      if (tray && keepInTray && !quitting && !closing) {
        event.preventDefault();
        window.hide();
        if (!toldAboutTray) {
          toldAboutTray = true;
          tray.displayBalloon({ title: 'Wayfarer is still running', content: 'Double-click its tray icon to reopen. Use Quit Wayfarer to exit.' });
        }
        return;
      }
      prepareToClose();
    });
    window.on('session-end', prepareToClose);
    window.on('closed', () => {
      prepareToClose();
      mainWindow = null;
    });
    window.loadFile(path.join(__dirname, 'renderer/index.html'), onboardingPreview ? { query: { 'onboarding-preview': '1' } } : {}).catch(error => {
      if (windowAvailable()) console.warn('Could not open Wayfarer:', error.message);
    });
  });
  app.on('window-all-closed', () => app.quit());
}














