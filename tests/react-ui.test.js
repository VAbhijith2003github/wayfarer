const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { initialState } = require('../src/domain/game');
const { workspaceRecords } = require('../src/domain/workspace-sync');

async function openWorkspace(seed = initialState(), cloud = null) {
  let saved = structuredClone(seed);
  const errors = [], console = new VirtualConsole();
  console.on('jsdomError', error => { if (!/Not implemented: (Window's scrollTo|HTMLCanvasElement)/.test(error.message)) errors.push(error); });
  console.on('error', (...args) => errors.push(new Error(args.join(' '))));
  const noop = () => {}, asyncNoop = async () => {};
  const dom = await JSDOM.fromFile(path.join(__dirname, '../dist/renderer/index.html'), {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: console,
    beforeParse(window) {
      window.structuredClone = structuredClone;
      window.scrollTo = noop;
      window.matchMedia = () => ({ matches: false, addEventListener: noop, removeEventListener: noop });
      window.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
      window.Element.prototype.animate = () => ({ finished: Promise.resolve(), cancel: noop });
      window.Element.prototype.getAnimations = () => [];
      window.HTMLElement.prototype.scrollIntoView = noop;
      window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new window.Event('close')); };
      window.wayfarerProgress = { load: () => ({ state: structuredClone(saved), path: 'isolated-test' }),
        save: value => { saved = JSON.parse(JSON.stringify(value)); return true; }, backups: async () => [], openFolder: asyncNoop };
      window.wayfarerPower = { pending: async () => null, onSleepPause: noop, acknowledge: noop };
      window.wayfarerWindow = { control: noop, onMaximized: noop, onStopAlarm: noop, onOpenPopout: noop, trayState: noop, trayAlarm: noop };
      window.wayfarerNotifications = { show: async () => true, onOpenCentre: noop, onOpenOverview: noop };
      window.wayfarerTimer = { update: noop, onToggle: noop, onVisibility: noop, toggle: noop, dismiss: noop };
      if (cloud) window.wayfarerCloudAccount = cloud;
    }
  });
  await new Promise(resolve => dom.window.addEventListener('load', resolve, { once: true }));
  await new Promise(resolve => setTimeout(resolve, 40));
  return { dom, window: dom.window, document: dom.window.document, errors, saved: () => saved };
}

test('React preserves every workspace route, desktop shell, and safe dialog defaults', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  assert.ok(document.querySelector('#react-app')._reactRootContainer === undefined);
  assert.equal(document.querySelector('.brand').textContent.includes('Wayfarer'), true);
  for (const page of ['quests', 'journal', 'habits', 'history', 'clock-tools', 'notifications', 'settings', 'camp']) {
    document.querySelector(`[data-page="${page}"]`).click();
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal(document.querySelector('#view').dataset.page, page);
    assert.ok(document.querySelector('#view').textContent.trim().length > 0, page);
  }
  document.querySelector('[data-action="new"]').click();
  assert.equal(document.querySelector('#dialog').open, true);
  const form = document.querySelector('#form');
  assert.ok(form.elements.title);
  form.elements.title.value = 'React migration test task';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(app.saved().quests.some(task => task.title === 'React migration test task'));
  document.querySelector('[data-action="new"]').click();
  assert.equal(document.querySelector('#form').elements.title.value, '');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('React sync subscribes once, uploads local changes and applies remote changes without polling', async t => {
  const seed = initialState();
  seed.cloudWorkspaceSync = { uid: 'test-user', enabled: true, legacyImported: true, acknowledged: {}, pending: {} };
  for (const [id, record] of workspaceRecords(seed)) seed.cloudWorkspaceSync.acknowledged[id] = JSON.stringify(record);
  let change, watches = 0, reads = 0, uploads = 0, downloads = 0;
  const cloud = {
    device: 'A', status: async () => ({ user: { uid: 'test-user', email: 'test@example.com' } }),
    watch: async () => { watches++; return { connected: true }; }, unwatch: async () => ({}),
    onChange: callback => { change = callback; return () => { change = null; }; },
    uploadWorkspace: async records => { uploads++; return { uploaded: records.map(r => r.operationId) }; },
    downloadWorkspace: async () => { downloads++; throw Error('Unexpected whole-workspace download'); },
    getLiveTimer: async () => { reads++; return { timer: null, version: null }; }
  };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  const wait = () => new Promise(resolve => setTimeout(resolve, 250));
  await wait();
  assert.equal(watches, 1);
  const remote = initialState();
  remote.quests.push({ id: 'remote-task', title: 'Remote React task', target: 25, focus: 0, created: Date.now(), completed: null });
  const record = [...workspaceRecords(remote).values()].find(r => r.kind === 'task');
  change({ kind: 'workspace', uid: 'test-user', records: [record] });
  await wait();
  assert.ok(app.saved().quests.some(task => task.id === 'remote-task'));
  app.document.querySelector('[data-action="new"]').click();
  const form = app.document.querySelector('#form');
  form.elements.title.value = 'Local React task';
  form.dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  await wait();
  assert.ok(uploads > 0, JSON.stringify({ pending: app.saved().cloudWorkspaceSync.pending, notice: app.document.querySelector('#cloud-task-sync-status')?.textContent, errors: app.errors.map(e => e.message), tasks: app.saved().quests.map(q => q.title) }));
  app.window.eval("state.quests.find(task => task.id === 'remote-task').title = 'Newer local edit'; save();");
  await wait();
  assert.equal(app.saved().quests.find(task => task.id === 'remote-task').title, 'Newer local edit', 'cached cloud records cannot revert an acknowledged local edit');
  const before = { uploads, reads, watches };
  app.window.dispatchEvent(new app.window.Event('focus'));
  for (let i = 0; i < 4; i++) await wait();
  assert.deepEqual({ uploads, reads, watches }, before, 'idle and focus do not cause cloud reads or resubscription');
  assert.equal(downloads, 0);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('React preserves journal editing, alarm repeat controls and settings selections', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="journal"]').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  const title = document.querySelector('#journal-page-title');
  for (const value of ['React journal', 'Updated React journal']) {
    title.value = value; title.dispatchEvent(new window.Event('input', { bubbles: true }));
  }
  assert.ok(Object.values(app.saved().journalTitles).includes('Updated React journal'));
  assert.ok([...document.querySelectorAll('.calendar-preview')].some(cell => cell.textContent === 'Updated React journal'));
  document.querySelector('[data-page="clock-tools"]').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  document.querySelector('[data-action="clock-view"][data-id="alarms"]').click();
  document.querySelector('[data-action="clock-add-alarm"]').click();
  const form = document.querySelector('#form');
  form.elements.repeatAlarm.checked = true;
  form.elements.repeatAlarm.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(form.querySelector('.alarm-repeat-days').hidden, false);
  const day = form.querySelector('[name="alarmDays"]'); day.checked = true;
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.saved().clock.alarms.length, 1);
  assert.equal(document.querySelector('#clock-alarm-list [data-action="clock-edit-alarm"]') !== null, true);
  document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  window.eval("state.settings.theme = 'studio-black'; state.settings.font = 'inter'; save(); render();");
  assert.equal(document.documentElement.dataset.theme, 'studio-black');
  assert.equal(document.documentElement.dataset.font, 'inter');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('React virtual history and task views survive repeated mounting and scrolling', async t => {
  const seed = initialState();
  seed.notifications = Array.from({ length: 120 }, (_, i) => ({ title: 'Entry ' + i, at: Date.now() - i * 60000, body: '', read: false }));
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  for (let i = 0; i < 3; i++) {
    document.querySelector('[data-page="notifications"]').click();
    await new Promise(resolve => setTimeout(resolve, 10));
    const panel = document.querySelector('[data-history-scroll="notifications"]');
    panel.scrollTop = 8000;
    panel.dispatchEvent(new window.Event('scroll'));
    assert.ok(panel.querySelectorAll('.history-entry').length < 120);
    document.querySelector('[data-page="quests"]').click();
    await new Promise(resolve => setTimeout(resolve, 10));
    for (const view of ['list', 'calendar', 'timeline', 'kanban']) {
      window.eval(`state.settings.questView = '${view}'; render();`);
      assert.ok(document.querySelector('#view').textContent.trim());
    }
  }
  document.querySelector('[data-page="history"]').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  const chart = document.querySelector('.report-chart-scroll');
  Object.defineProperty(chart, 'clientWidth', { value: 700 });
  chart.dispatchEvent(new window.Event('scroll'));
  assert.equal(chart.querySelector('.report-bucket').namespaceURI, 'http://www.w3.org/2000/svg');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('React floating timer retains pause, resume, start-break and dismiss actions', async t => {
  let receive, command, dismissed = false, released = false;
  const errors = [], console = new VirtualConsole(); console.on('jsdomError', e => errors.push(e.message));
  const dom = await JSDOM.fromFile(path.join(__dirname, '../dist/renderer/timer.html'), {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: console,
    beforeParse(window) { window.wayfarerTimer = {
      subscribe: callback => { receive = callback; return () => { released = true; }; },
      toggle: value => { command = value; }, dismiss: () => { dismissed = true; }
    }; }
  });
  t.after(() => dom.window.close());
  await new Promise(resolve => dom.window.addEventListener('load', resolve, { once: true }));
  await new Promise(resolve => setTimeout(resolve, 25));
  const timer = { started: null, created: 123, duration: 300000, remaining: 125000, mode: 'focus', theme: 'studio-black', font: 'inter' };
  receive(timer); await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(dom.window.document.querySelector('#remaining').textContent, '02:05');
  assert.equal(dom.window.document.querySelector('#toggle').title, 'Resume timer');
  dom.window.document.querySelector('#toggle').click();
  assert.equal(command.created, 123);
  receive({ ...timer, breakReady: true }); await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(dom.window.document.querySelector('#toggle').title, 'Start break');
  dom.window.document.querySelector('#toggle').click(); assert.equal(command.breakReady, true);
  dom.window.document.querySelector('#hide').click(); assert.equal(dismissed, true);
  assert.deepEqual(errors, []);
});

test('React alarm popup escapes its label and keeps the stop control functional', async t => {
  let stopped = false;
  const filename = path.join(__dirname, '../dist/renderer/alarm-popup.html');
  const dom = await JSDOM.fromFile(filename, {
    url: require('node:url').pathToFileURL(filename).href + '?label=' + encodeURIComponent('<img src=x onerror=alert(1)>'),
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true,
    beforeParse(window) { window.wayfarerWindow = { stopAlarmPopup: () => { stopped = true; } }; }
  });
  t.after(() => dom.window.close());
  await new Promise(resolve => dom.window.addEventListener('load', resolve, { once: true }));
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(dom.window.document.querySelector('#alarm-label').textContent, '<img src=x onerror=alert(1)>');
  assert.equal(dom.window.document.querySelector('img'), null);
  dom.window.document.querySelector('button').click(); assert.equal(stopped, true);
});
