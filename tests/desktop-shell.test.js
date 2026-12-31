const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { EventEmitter } = require('node:events');

// Exercise actual main-process handlers without a Windows desktop, real tray,
// notifications, shortcuts or user profile. This is not live OS delivery proof.
async function openDesktop(t, { customProfile = true, packaged = false, windowsStore = false, updater = null } = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-shell-'));
  const windows = [], notifications = [], trays = [], handlers = new Map(), intervals = [];
  const ipcMain = new EventEmitter(); ipcMain.handle = (name, handler) => handlers.set(name, handler);
  const app = new EventEmitter();
  Object.assign(app, {
    isPackaged: packaged,
    commandLine: { getSwitchValue: name => name === 'user-data-dir' && customProfile ? directory : '', hasSwitch: () => false },
    getPath: name => path.join(directory, name), setPath() {}, setName() {}, getAppPath: () => directory,
    setAppUserModelId(value) { this.appId = value; }, setToastActivatorCLSID() {},
    setAsDefaultProtocolClient(scheme) { this.protocol = scheme; },
    setLoginItemSettings(settings) { (this.loginItemCalls ??= []).push(settings); },
    requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(),
    quit() { this.emit('before-quit'); this.quitCalled = true; },
  });
  class Window extends EventEmitter {
    constructor(options) {
      super(); this.options = options; this.visible = false; this.minimized = false; this.maximized = false; this.destroyed = false;
      this.webContents = new EventEmitter(); this.webContents.sent = [];
      this.webContents.send = (...message) => this.webContents.sent.push(message);
      this.webContents.isDestroyed = () => this.destroyed;
      this.webContents.setWindowOpenHandler = handler => { this.openHandler = handler; };
      windows.push(this);
    }
    setAppDetails(value) { this.appDetails = value; }
    removeMenu() {} focus() { this.focused = true; }
    show() { this.visible = true; this.emit('show'); } showInactive() { this.show(); }
    hide() { this.visible = false; this.emit('hide'); }
    isVisible() { return this.visible; } isDestroyed() { return this.destroyed; }
    isMinimized() { return this.minimized; } minimize() { this.minimized = true; }
    restore() { this.minimized = false; }
    isMaximized() { return this.maximized; }
    maximize() { this.maximized = true; this.emit('maximize'); }
    unmaximize() { this.maximized = false; this.emit('unmaximize'); }
    getBounds() { return { x: 0, y: 0, width: 1300, height: 880 }; }
    close() { const event = { preventDefault() { this.prevented = true; } }; this.emit('close', event); if (!event.prevented) this.destroy(); }
    destroy() { if (!this.destroyed) { this.destroyed = true; this.visible = false; this.emit('closed'); } }
    loadFile(file, options) { this.file = file; this.fileOptions = options; queueMicrotask(() => { this.emit('ready-to-show'); this.webContents.emit('did-finish-load'); }); return Promise.resolve(); }
  }
  class Toast extends EventEmitter {
    constructor(options) { super(); this.options = options; notifications.push(this); }
    static isSupported() { return true; }
    show() { this.emit('show'); } close() { this.closed = true; this.emit('close'); }
  }
  class Tray extends EventEmitter {
    constructor() { super(); trays.push(this); } setToolTip(value) { this.tooltip = value; }
    setContextMenu(value) { this.menu = value; } displayBalloon() {} destroy() { this.destroyed = true; }
  }
  const electron = { app, BrowserWindow: Window, ipcMain, Notification: Toast, Tray,
    safeStorage: { isEncryptionAvailable: () => true, encryptString: value => Buffer.from(value), decryptString: value => value.toString() },
    Menu: { buildFromTemplate: items => items }, nativeImage: { createFromPath: () => ({ isEmpty: () => false }) },
    screen: { getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1366, height: 768 } }) },
    powerMonitor: new EventEmitter(), shell: { writeShortcutLink: () => true }, dialog: {} };
  const entry = path.resolve(__dirname, '../src/desktop/main.js'), requireFromMain = createRequire(entry);
  const context = { __WAYFARER_LOCAL_ONLY__: false, require: name => name === 'electron' ? electron : name === 'electron-updater' ? { autoUpdater: updater } : requireFromMain(name), __dirname: path.dirname(entry),
    process: { platform: 'win32', windowsStore, argv: [], execPath: 'X:/Disposable/Wayfarer.exe', resourcesPath: 'X:/Disposable/resources' }, console, AbortController,
    setInterval: (...args) => { const timer = setInterval(...args); intervals.push(timer); return timer; },
    clearInterval, setTimeout, clearTimeout };
  t.after(() => { app.emit('before-quit'); windows.forEach(window => window.destroy()); intervals.forEach(clearInterval); fs.rmSync(directory, { recursive: true, force: true }); });
  vm.runInNewContext(fs.readFileSync(entry, 'utf8'), context, { filename: entry });
  await new Promise(resolve => setImmediate(resolve));
  return { app, windows, notifications, tray: trays[0], main: windows[0],
    send(name, ...args) { ipcMain.emit(name, { sender: windows[0].webContents }, ...args); },
    invoke(name, ...args) { return handlers.get(name)({ sender: windows[0].webContents }, ...args); },
    ipcMain, handlers };
}

test('desktop window controls minimize, toggle maximization and hide to tray without quitting', async t => {
  const desktop = await openDesktop(t), { main, tray, app } = desktop;
  desktop.send('window:control', 'minimize'); assert.equal(main.minimized, true);
  desktop.send('window:control', 'maximize'); assert.equal(main.maximized, true);
  desktop.send('window:control', 'maximize'); assert.equal(main.maximized, false);
  desktop.send('window:control', 'close');
  assert.ok(main.webContents.sent.some(([name]) => name === 'unsaved:close-request'));
  desktop.send('unsaved:close-result', true);
  assert.equal(main.visible, false); assert.equal(main.destroyed, false);
  assert.notEqual(app.quitCalled, true);
  tray.menu.find(item => item.label === 'Open Wayfarer').click();
  assert.equal(main.visible, true); assert.equal(main.minimized, false);
  tray.menu.find(item => item.label === 'Today’s Plan').click();
  assert.ok(main.webContents.sent.some(([name]) => name === 'notifications:open-overview'));
  tray.menu.find(item => item.label === 'Notifications').click();
  assert.ok(main.webContents.sent.some(([name]) => name === 'notifications:open-centre'));
});

test('installed build preserves the personal app identity across upgrades', async t => {
  const desktop = await openDesktop(t, { customProfile: false });
  assert.equal(desktop.app.appId, 'Wayfarer.Personal');
  assert.equal(desktop.main.appDetails.appId, desktop.app.appId);
  assert.equal(desktop.main.appDetails.appIconPath, desktop.main.options.icon);
  assert.equal(path.basename(desktop.main.appDetails.appIconPath), 'wayfarer-diamond-tick.ico');
  assert.equal(desktop.app.protocol, 'wayfarer');
  assert.ok(desktop.handlers.has('cloud-host'));
  assert.ok(desktop.main.options.webPreferences.additionalArguments.includes('--wayfarer-cloud'));
  assert.ok(!desktop.main.options.webPreferences.additionalArguments.includes('--wayfarer-cloud-test'));
});

test('Store package keeps its manifest taskbar identity and does not use the GitHub updater', async t => {
  const desktop = await openDesktop(t, { customProfile: false, packaged: true, windowsStore: true });
  assert.equal(desktop.app.appId, undefined);
  assert.equal(desktop.main.appDetails, undefined);
  assert.equal(desktop.app.protocol, 'wayfarer');
});

test('Windows startup follows the saved preference and test profiles never register', async t => {
  const { initialState } = require('../src/domain/game');
  const desktop = await openDesktop(t, { customProfile: false });
  const state = initialState();
  state.settings.startInTray = true;
  desktop.send('progress:save', state);
  assert.equal(desktop.app.loginItemCalls.at(-1).openAtLogin, true);
  assert.equal(desktop.app.loginItemCalls.at(-1).args[0], '--startup');
  assert.equal(desktop.app.loginItemCalls.at(-1).path, 'X:/Disposable/Wayfarer.exe');
  const count = desktop.app.loginItemCalls.length;
  desktop.send('progress:save', state);
  assert.equal(desktop.app.loginItemCalls.length, count);
  state.settings.startInTray = false;
  desktop.send('progress:save', state);
  assert.equal(desktop.app.loginItemCalls.at(-1).openAtLogin, false);
  const preview = await openDesktop(t);
  preview.send('progress:save', state);
  assert.equal(preview.app.loginItemCalls, undefined);
});

test('minimized alarms expose a popup and Stop Alarm through popup, tray and notification', async t => {
  const desktop = await openDesktop(t), { main, tray } = desktop;
  main.minimize();
  for (const route of ['popup', 'tray', 'toast']) {
    const token = 'alarm-' + route;
    desktop.send('tray:alarm', token, 'Synthetic alarm');
    await new Promise(resolve => setImmediate(resolve));
    const popup = desktop.windows.at(-1);
    assert.equal(popup.options.title, 'Wayfarer Alarm'); assert.equal(popup.options.alwaysOnTop, true);
    assert.equal(popup.visible, true); assert.equal(main.minimized, true);
    assert.ok(tray.menu.some(item => item.label === 'Stop Alarm'));
    if (route === 'popup') desktop.ipcMain.emit('alarm-popup:stop', { sender: popup.webContents });
    if (route === 'tray') tray.menu.find(item => item.label === 'Stop Alarm').click();
    if (route === 'toast') {
      assert.equal(await desktop.invoke('notifications:show', 'clock', 'Alarm'), true);
      const toast = desktop.notifications.at(-1);
      assert.equal(toast.options.actions[0].text, 'Stop Alarm');
      toast.emit('action', { actionIndex: 0 });
    }
    assert.equal(popup.destroyed, true);
    assert.ok(main.webContents.sent.some(([name, value]) => name === 'tray:stop-alarm' && value === token));
    assert.ok(!tray.menu.some(item => item.label === 'Stop Alarm'));
  }
});

test('notification clicks reopen the correct screen and use the preview app identity', async t => {
  const desktop = await openDesktop(t), { app, main } = desktop;
  assert.equal(app.appId, 'Wayfarer.Desktop.Test');
  for (const [kind, value, channel] of [['task', 'Synthetic task', 'notifications:open-centre'], ['focus', null, 'notifications:open-overview']]) {
    main.minimize(); main.hide();
    assert.equal(await desktop.invoke('notifications:show', kind, value), true);
    desktop.notifications.at(-1).emit('click');
    assert.equal(main.visible, true); assert.equal(main.minimized, false);
    assert.ok(main.webContents.sent.some(([name]) => name === channel));
  }
  assert.equal(await desktop.invoke('notifications:show', 'task', ''), false);
  assert.equal(await desktop.handlers.get('notifications:show')({ sender: {} }, 'focus'), false);
});

test('pop-out survives focus completion as a break offer and can be reopened after dismissing', async t => {
  const desktop = await openDesktop(t), { main, tray } = desktop;
  const focus = { mode: 'focus', started: 100, remaining: 60000, created: 100 };
  desktop.send('timer:update', focus, false);
  await new Promise(resolve => setImmediate(resolve));
  const popup = desktop.windows.at(-1); assert.equal(popup.options.title, 'Wayfarer Timer'); assert.equal(popup.visible, true);
  const offer = { mode: 'rest', started: null, remaining: 300000, created: 200, breakReady: true };
  desktop.send('timer:update', offer, false);
  assert.equal(popup.destroyed, false); assert.equal(popup.visible, true);
  assert.equal(popup.webContents.sent.at(-1)[1].breakReady, true);
  desktop.send('tray:state', { timer: offer, unread: 0 });
  tray.menu.find(item => item.label === 'Start Break').click();
  assert.ok(main.webContents.sent.some(([name, value]) => name === 'timer:toggle-request' && value.breakReady));
  desktop.send('timer:dismiss'); assert.equal(popup.visible, false);
  desktop.send('timer:update', offer, true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(popup.destroyed, true); assert.equal(desktop.windows.at(-1).visible, true);
});

test('desktop shutdown cleans up pop-outs, alarm popup, notifications and tray', async t => {
  const desktop = await openDesktop(t);
  desktop.send('timer:update', { mode: 'focus', started: 100, remaining: 60000, created: 100 });
  desktop.send('tray:alarm', 'shutdown-alarm', 'Synthetic alarm');
  await new Promise(resolve => setImmediate(resolve));
  await desktop.invoke('notifications:show', 'focus');
  desktop.app.emit('before-quit'); desktop.main.close();
  desktop.send('unsaved:close-result', true); desktop.main.close();
  assert.ok(desktop.windows.every(window => window.destroyed));
  assert.equal(desktop.tray.destroyed, true);
  assert.ok(desktop.notifications.every(notification => notification.closed));
});

test('secondary windows cannot read workspace data or open its save folder', async t => {
  const desktop = await openDesktop(t);
  const request = { sender: {} };
  desktop.ipcMain.emit('progress:load', request);
  assert.equal(request.returnValue.state, undefined);
  assert.match(request.returnValue.error, /main window/);
  assert.match(await desktop.handlers.get('progress:folder')({ sender: {} }), /main window/);
});

test('packaged release waits for an approved quit before installing an update', async t => {
  const updater = new EventEmitter();
  updater.checkForUpdates = async () => {};
  updater.quitAndInstall = (...args) => { updater.installArgs = args; };
  const desktop = await openDesktop(t, { customProfile: false, packaged: true, updater });
  assert.equal(desktop.main.appDetails.appIconPath, path.join('X:/Disposable/resources', 'wayfarer-diamond-tick.ico'));
  assert.equal(desktop.main.appDetails.appIconPath.includes('.asar'), false);
  assert.equal(updater.autoDownload, true);
  assert.equal(updater.autoInstallOnAppQuit, false);
  updater.emit('update-downloaded', { version: '2.1.8' });
  assert.ok(desktop.tray.menu.some(item => item.label.includes('Update ready')));
  desktop.tray.menu.find(item => item.label === 'Quit Wayfarer').click();
  desktop.main.close();
  desktop.send('unsaved:close-result', false);
  assert.equal(updater.installArgs, undefined);
  desktop.tray.menu.find(item => item.label === 'Quit Wayfarer').click();
  desktop.main.close();
  desktop.send('unsaved:close-result', true);
  assert.deepEqual(updater.installArgs, [true, false]);
});
