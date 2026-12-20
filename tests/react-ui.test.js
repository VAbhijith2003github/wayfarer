const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { JSDOM, VirtualConsole } = require('jsdom');
const { initialState } = require('../src/domain/game');
const { workspaceRecords, workspaceKey } = require('../src/domain/workspace-sync');

async function openWorkspace(seed = initialState(), cloud = null, recovery = new Map(), onboardingPreview = false) {
  let saved = structuredClone(seed);
  let timerToggle;
  const errors = [], console = new VirtualConsole();
  console.on('jsdomError', error => { if (!/Not implemented: (Window's scrollTo|HTMLCanvasElement)/.test(error.message)) errors.push(error); });
  console.on('error', (...args) => errors.push(new Error(args.join(' '))));
  const noop = () => {}, asyncNoop = async () => {};
  const htmlPath = path.join(__dirname, process.env.WAYFARER_LOCAL_TEST ? '../release-local/renderer/index.html' : '../dist/renderer/index.html');
  const dom = await JSDOM.fromFile(htmlPath, {
    ...(onboardingPreview ? { url: pathToFileURL(htmlPath).href + '?onboarding-preview=1' } : {}),
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: console,
    beforeParse(window) {
      window.structuredClone = structuredClone;
      Object.defineProperty(window,'localStorage',{value:{getItem:key=>recovery.get(key)??null,setItem:(key,value)=>recovery.set(key,value),removeItem:key=>recovery.delete(key)}});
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
      window.wayfarerTimer = { update: noop, onToggle: callback => { timerToggle = callback; }, onVisibility: noop, toggle: noop, dismiss: noop };
      if (cloud) window.wayfarerCloudAccount = cloud;
    }
  });
  await new Promise(resolve => dom.window.addEventListener('load', resolve, { once: true }));
  await new Promise(resolve => setTimeout(resolve, 40));
  return { dom, window: dom.window, document: dom.window.document, errors, saved: () => saved, toggleTimer: expected => timerToggle(expected) };
}

test('unsaved settings require a decision before leaving and save before navigation', async t => {
  const app = await openWorkspace(); t.after(() => app.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 30));
  const input = document.querySelector('#settings-form [name="focus"]');
  input.value = '41'; input.dispatchEvent(new window.Event('input', { bubbles: true }));
  document.querySelector('[data-page="quests"]').click();
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(document.querySelector('#view').dataset.page, 'settings');
  assert.ok(document.querySelector('.unsaved-dialog').open);
  document.querySelector('.unsaved-dialog button').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  document.querySelector('[data-page="quests"]').click();
  document.querySelector('.unsaved-dialog .primary').click();
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(app.saved().settings.focus, 41);
  assert.equal(document.querySelector('#view').dataset.page, 'quests');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('time fields format compact digits before blur and keep their saved meaning', async t => {
  const seed = initialState();
  seed.settings.timeFormat = '12';
  const app = await openWorkspace(seed); t.after(() => app.window.close());
  app.document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  const input = app.document.querySelector('#settings-form [name="reminderTime"]');
  input.focus();
  input.value = '';
  for (const digit of '0300') {
    input.value += digit;
    input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  }
  assert.equal(input.value, '3:00');
  assert.equal(app.document.activeElement, input);
  input.value += 'x';
  input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  assert.equal(input.value, '3:00', 'letters are rejected immediately');
  const period = app.document.querySelector('#settings-form [name="reminderTimePeriod"]');
  period.value = 'PM';
  period.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  app.document.querySelector('#settings-form').dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.saved().settings.reminderTime, '15:00');
  app.document.querySelector('[data-action="new"]').click();
  const form = app.document.querySelector('#form');
  form.elements.title.value = 'Afternoon task';
  const scheduled = form.elements.scheduledTime;
  scheduled.value = '300';
  scheduled.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  assert.equal(scheduled.value, '3:00');
  form.elements.scheduledTimePeriod.value = 'PM';
  form.dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.saved().quests.find(task => task.title === 'Afternoon task')?.reminderTime, '15:00');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('typing a colon time keeps the minutes editable until 11:10 is complete', async t => {
  const seed = initialState(); seed.settings.timeFormat = '12';
  const app = await openWorkspace(seed); t.after(() => app.window.close());
  app.document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  const input = app.document.querySelector('#settings-form [name="reminderTime"]');
  input.focus();
  input.value = '';
  for (const [character, expected] of [['1', '1'], ['1', '11'], [':', '11:'], ['1', '11:1'], ['0', '11:10']]) {
    input.value += character;
    input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
    assert.equal(input.value, expected);
  }
  app.document.querySelector('#settings-form [name="reminderTimePeriod"]').value = 'PM';
  app.document.querySelector('#settings-form').dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.saved().settings.reminderTime, '23:10');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('four-digit times remain typeable after ambiguous third digits', async t => {
  const app = await openWorkspace(); t.after(() => app.window.close());
  app.document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  const input = app.document.querySelector('#settings-form [name="reminderTime"]');
  for (const [entry, expected] of [['1100', '11:00'], ['1110', '11:10'], ['2220', '22:20'], ['300', '03:00']]) {
    input.value = '';
    for (const [index, digit] of [...entry].entries()) {
      input.value += digit;
      input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
      if (index === 2 && /^[012]/.test(entry)) assert.equal(input.value, entry.slice(0, 3));
    }
    assert.equal(input.value, expected);
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('local release has no cloud account entry or SDK script', { skip: !process.env.WAYFARER_LOCAL_TEST }, async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  assert.equal(app.document.querySelector('.sidebar-account'), null);
  assert.equal(app.document.querySelector('script[src*="generated/cloud"]'), null);
  assert.equal(app.window.wayfarerCloudAccount, undefined);
  app.document.querySelector('[data-page="settings"]').click();
  assert.ok(!app.document.querySelector('#view').textContent.includes('Cloud account'));
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('Overview keeps focus time and pledge progress in separate cards', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const focusCard = app.document.querySelector('.overview-bento .overview-logged');
  const pledgeCard = app.document.querySelector('.overview-pledge .card');
  assert.match(focusCard.textContent, /Focus today/);
  assert.match(focusCard.textContent, /Logged focus time/);
  assert.ok(!focusCard.contains(pledgeCard));
  assert.match(pledgeCard.textContent, /Focus pledge/);
  assert.ok(pledgeCard.querySelector('.insight-gauge'));
  assert.equal(pledgeCard.querySelector('.pledge-help [tabindex]').getAttribute('aria-label'), 'How focus pledge works');
  assert.equal(app.document.querySelectorAll('.overview-pledge').length, 1);
});

test('first run shows onboarding progress and existing saves bypass it', async t => {
  const existing = await openWorkspace(); t.after(() => existing.dom.window.close());
  assert.equal(existing.document.querySelector('.onboarding-dialog'), null);
  const recovery = new Map();
  const fresh = await openWorkspace(null, null, recovery); t.after(() => fresh.dom.window.close());
  const dialog = fresh.document.querySelector('.onboarding-overlay');
  const initialSave = structuredClone(fresh.saved());
  assert.equal(dialog?.getAttribute('aria-modal'), 'true');
  assert.equal(dialog.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'), '1');
  assert.equal(dialog.querySelector('[role="progressbar"]').getAttribute('aria-valuemax'), '4');
  assert.equal(fresh.document.querySelector('#startup-screen'), null);
  dialog.querySelector('.onboarding-actions .primary').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(dialog.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'), '2');
  assert.match(dialog.textContent, /Give each task its place/);
  dialog.querySelector('.onboarding-skip').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(fresh.document.querySelector('.onboarding-overlay'), null);
  assert.equal(recovery.get('wayfarer:onboarding:v1'), 'done');
  assert.deepEqual(fresh.saved(), initialSave);
  assert.deepEqual(fresh.errors.map(error => error.message), []);
  const preview = await openWorkspace(initialState(), null, new Map([['wayfarer:onboarding:v1', 'done']]), true);
  t.after(() => preview.dom.window.close());
  assert.equal(preview.document.querySelector('.onboarding-overlay')?.getAttribute('aria-modal'), 'true');
});

test('Overview has a horizontal timeline while Tasks keeps its vertical planner', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const overview = app.document.querySelector('.overview-timeline');
  assert.ok(overview.querySelector('.day-timeline'));
  assert.match(overview.textContent, /Nothing scheduled or logged today/);
  assert.ok(overview.querySelector('.day-timeline-layout'));
  assert.match(overview.querySelector('.day-timeline-labels').textContent, /PlannedFocus logged/);
  assert.ok(overview.querySelector('.day-timeline-now'));
  assert.equal(overview.querySelector('.day-timeline-overview-strip'), null);
  overview.querySelector('.day-timeline-empty button').click();
  assert.equal(app.document.querySelector('#view').dataset.page, 'quests');
  const planner = app.document.querySelector('.planner-day .planner-scroll');
  assert.ok(planner);
  assert.equal(planner.querySelectorAll('.planner-hour').length, 24);
  assert.equal(app.document.querySelector('.planner-day .day-timeline'), null);
  assert.ok(planner.querySelector('.planner-track'));
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('shared timeline shows named planned and focus intervals with a Now marker', async t => {
  const { dateKey } = require('../src/domain/game');
  const date = dateKey(Date.now());
  const seed = initialState();
  seed.quests.push({ id: 'timeline-task', title: 'Write proposal', project: null, target: 30, focus: 0, completed: null, plannedDate: date, reminderTime: '10:00', scheduleDuration: 45 });
  seed.sessions.push({ id: 'timeline-focus', quest: 'timeline-task', mode: 'focus', start: +new Date(`${date}T11:00:00`), duration: 25 * 60000 });
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const overview = app.document.querySelector('.overview-timeline');
  assert.equal(overview.querySelectorAll('.day-timeline-block').length, 2);
  assert.match(overview.querySelector('.day-timeline-planned').textContent, /Write proposal.*10:00/s);
  assert.match(overview.querySelector('.day-timeline-focus').textContent, /Write proposal.*11:00/s);
  assert.match(overview.querySelector('.day-timeline-now').textContent, /Now/);
  assert.equal(overview.querySelector('.day-timeline-overview-strip'), null);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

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

test('sidebar account shows identity and live connection changes on every route', { skip: !fs.existsSync(path.join(__dirname, '../dist/renderer/generated/cloud.js')) }, async t => {
  const seed = initialState();
  seed.cloudWorkspaceSync = { uid: 'sidebar-user', enabled: true, acknowledged: Object.fromEntries([...workspaceRecords(seed)].map(([key, record]) => [key, JSON.stringify(record)])), pending: {} };
  let change;
  const cloud = { preview: false, status: async () => ({ user: { uid: 'sidebar-user', email: 'sidebar@example.com', displayName: 'Sidebar User' } }),
    watch: async () => ({}), unwatch: async () => ({}), onChange: callback => { change = callback; return () => {}; },
    uploadWorkspace: async records => ({ uploaded: records.map(record => record.operationId), queued: true }) };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  const { document, window } = app;
  const account = () => document.querySelector('.sidebar-account');
  assert.match(account().textContent, /sidebar@example.com/);
  assert.match(account().textContent, /Sidebar User/);
  document.querySelector('[data-page="journal"]').click();
  for (const [fromCache, pending, expected] of [[false, false, 'Up to date'], [false, true, 'Changes pending'], [true, false, 'Offline']]) {
    change({ kind: 'workspace', uid: 'sidebar-user', records: [], fromCache, pending });
    await new Promise(resolve => setTimeout(resolve, 35));
    assert.match(account().querySelector('[role="status"]').textContent, new RegExp(expected));
    assert.equal(document.querySelector('#view').dataset.page, 'journal');
  }
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
  window.dispatchEvent(new window.Event('offline'));
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(account().querySelector('[role="status"]').textContent, 'Offline');
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
  window.fetch = () => Promise.reject(Error('Internet unavailable'));
  window.dispatchEvent(new window.Event('online'));
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(account().querySelector('[role="status"]').textContent, 'Offline');
  window.fetch = () => Promise.resolve({});
  window.dispatchEvent(new window.Event('focus'));
  change({ kind: 'workspace', uid: 'sidebar-user', records: [], fromCache: false, pending: false });
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.match(account().querySelector('[role="status"]').textContent, /Up to date/);
  assert.match(account().textContent, /sidebar@example.com/);
  account().click();
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(document.querySelector('#view').dataset.page, 'settings');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('local-only build hides cloud account access', { skip: fs.existsSync(path.join(__dirname, '../dist/renderer/generated/cloud.js')) }, async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  assert.equal(app.document.querySelector('.sidebar-account'), null);
  assert.equal(app.document.querySelector('[data-page="cloud-account"]'), null);
});

test('production sign-in stays local until first-sync confirmation is accepted', async t => {
  const seed = initialState();
  seed.quests.push({ id: 'personal-draft', title: 'A synthetic personal draft', target: 25, focus: 0, completed: null });
  let uploads = 0, watches = 0;
  const cloud = { preview: false, device: 'This device', status: async () => ({ user: { uid: 'personal-fixture', email: 'personal@example.com' } }),
    onChange: () => () => {}, unwatch: async () => ({}), watch: async () => { watches++; return {}; },
    uploadWorkspace: async records => { uploads++; return { uploaded: records.map(record => record.operationId) }; },
    getLiveTimer: async () => ({ timer: null, version: null }) };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  const { document, window } = app;
  assert.equal(document.title, 'Wayfarer'); assert.equal(document.querySelector('#view').dataset.page, 'camp');
  assert.equal(uploads, 0); assert.equal(watches, 0);
  document.querySelector('[data-page="settings"]').click(); await new Promise(resolve => setTimeout(resolve, 15));
  assert.equal(document.querySelector('[data-cloud-task="sample"]'), null);
  assert.ok(!document.querySelector('.cloud-account-card').textContent.includes('Private preview'));
  document.querySelector('[data-cloud-task="sync"]').click();
  assert.match(document.querySelector('#form').textContent, /personal@example.com/);
  assert.equal(uploads, 0); assert.equal(watches, 0);
  document.querySelector('#form [data-action="dismiss"]').click();
  assert.equal(app.saved().cloudWorkspaceSync, undefined);
  document.querySelector('[data-cloud-task="sync"]').click();
  document.querySelector('#form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.ok(uploads > 0); assert.ok(watches > 0);
  assert.equal(app.saved().cloudWorkspaceSync.uid, 'personal-fixture');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('all theme and font choices persist through settings navigation', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const themes = [...document.querySelectorAll('[data-action="theme"]')].map(button => button.dataset.id);
  assert.deepEqual(themes, ['porcelain', 'slate', 'plum-smoke', 'editor-dark', 'studio-black']);
  for (const theme of themes) {
    document.querySelector(`[data-action="theme"][data-id="${theme}"]`).click();
    assert.equal(document.documentElement.dataset.theme, theme);
    assert.equal(document.querySelector(`[data-action="theme"][data-id="${theme}"]`).getAttribute('aria-pressed'), 'true');
    assert.equal(app.saved().settings.theme, theme);
  }
  const fonts = [...document.querySelector('#interface-font').options].map(option => option.value);
  assert.equal(fonts.length, 9);
  for (const font of fonts) {
    const input = document.querySelector('#interface-font');
    input.value = font; input.dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(document.documentElement.dataset.font, font);
    assert.equal(app.saved().settings.font, font);
  }
  window.wayfarerWorkspace.render();
  assert.equal(document.querySelector('#interface-font').value, fonts.at(-1));
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('all full-screen styles open without an active timer and retain working close controls', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  let fullscreen = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreen });
  window.HTMLElement.prototype.requestFullscreen = async function () { fullscreen = this; document.dispatchEvent(new window.Event('fullscreenchange')); };
  document.exitFullscreen = async () => { fullscreen = null; document.dispatchEvent(new window.Event('fullscreenchange')); };
  for (const mode of ['workspace', 'background', 'dial', 'flip']) {
    window.wayfarerWorkspace.state.settings.fullscreenTheme = mode;
    document.querySelector('[data-action="fullscreen-focus"]').click();
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal(fullscreen?.id, 'focus-fullscreen', mode);
    assert.equal(document.querySelector('#focus-fullscreen').dataset.modeTheme, mode);
    assert.match(document.querySelector('#fullscreen-clock').textContent, /^\d+:\d{2}$/);
    assert.equal(document.querySelector('#fullscreen-pause').hidden, true);
    assert.equal(document.activeElement.id, 'fullscreen-close');
    if (mode === 'flip') assert.ok(document.querySelectorAll('.fullscreen-flap').length >= 4);
    document.querySelector('#fullscreen-close').click();
    assert.equal(fullscreen, null);
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('full-screen pause and resume keep the local focus session open', async t => {
  const seed = initialState(), now = Date.now();
  seed.quests.push({ id: 'fullscreen-task', title: 'Focus task', project: null, target: 25, focus: 0, completed: null });
  seed.timer = { quest: 'fullscreen-task', mode: 'focus', started: now, created: now, remaining: 25 * 60000, duration: 25 * 60000, project: null };
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  let fullscreen = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreen });
  window.HTMLElement.prototype.requestFullscreen = async function () { fullscreen = this; document.dispatchEvent(new window.Event('fullscreenchange')); };
  document.exitFullscreen = async () => { fullscreen = null; document.dispatchEvent(new window.Event('fullscreenchange')); };
  document.querySelector('[data-action="fullscreen-focus"]').click();
  await new Promise(resolve => setTimeout(resolve, 5));
  const control = document.querySelector('#fullscreen-pause');
  assert.equal(control.hidden, false);
  assert.equal(control.getAttribute('aria-label'), 'Pause timer');
  assert.equal(control.textContent.trim(), '');
  assert.ok(control.querySelector('.fullscreen-pause-icon'));
  control.click();
  assert.equal(app.saved().timer.started, null);
  assert.equal(control.getAttribute('aria-label'), 'Resume timer');
  assert.equal(control.dataset.action, 'resume');
  assert.equal(fullscreen?.id, 'focus-fullscreen');
  control.click();
  assert.ok(Number.isFinite(app.saved().timer.started));
  assert.equal(control.getAttribute('aria-label'), 'Pause timer');
  assert.equal(fullscreen?.id, 'focus-fullscreen');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('date-picker Escape restores focus and report arrows move a single selected day', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-action="new"]').click();
  const trigger = document.querySelector('#form .date-field-trigger');
  trigger.click();
  const picker = document.querySelector('.wayfarer-date-picker');
  assert.equal(picker.dataset.open, 'true');
  picker.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(picker.dataset.open, 'false'); assert.equal(document.activeElement, trigger);
  document.querySelector('[data-action="dismiss"]').click();
  document.querySelector('[data-page="history"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const panel = document.querySelector('.report-chart-scroll');
  Object.defineProperty(panel, 'clientWidth', { value: 700 });
  panel.dispatchEvent(new window.Event('scroll')); panel.focus();
  panel.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  assert.equal(panel.querySelector('.report-bucket-active').dataset.index, '1');
  panel.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
  assert.equal(panel.querySelector('.report-bucket-active').dataset.index, '0');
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
  app.window.wayfarerWorkspace.state.quests.find(task => task.id === 'remote-task').title = 'Newer local edit'; app.window.wayfarerWorkspace.save();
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
  assert.equal(app.saved().journalTitles?.[window.wayfarerWorkspace.journalDay], undefined);
  document.querySelector('[data-journal="save"]').click();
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
  window.wayfarerWorkspace.state.settings.theme = 'studio-black'; window.wayfarerWorkspace.state.settings.font = 'inter'; window.wayfarerWorkspace.save(); window.wayfarerWorkspace.render();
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
      window.wayfarerWorkspace.state.settings.questView = view; window.wayfarerWorkspace.render();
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
  const subscriptionDeadline = Date.now() + 1500;
  while (typeof receive !== 'function' && Date.now() < subscriptionDeadline) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(typeof receive, 'function', 'timer effect subscribed');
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

test('a fresh device ignores a retired cloud Area record', async t => {
  const seed = initialState(); let change, writes = 0;
  const cloud = { device: 'A', status: async () => ({ user: { uid: 'test-user', email: 'fixture@example.com' } }),
    watch: async () => ({}), unwatch: async () => ({}),
    onChange: callback => { change = callback; return () => {}; },
    uploadWorkspace: async records => { writes += records.length; return { uploaded: records.map(record => record.operationId), queued: true }; } };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  app.document.querySelector('[data-page="settings"]').click();
  app.document.querySelector('[data-cloud-task="sync"]').click();
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal(writes, 0);
  const record = { id: workspaceKey('area', 'Mind'), kind: 'area', key: 'Mind', data: { value: { id: 'Mind', name: 'Learning', xp: 900 } } };
  change({ kind: 'workspace', uid: 'test-user', records: [record] });
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal(app.saved().areas, undefined);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('offline React edits reach the SDK queue and reconnect does not recreate healthy listeners', async t => {
  const seed = initialState();
  seed.cloudWorkspaceSync = { uid: 'test-user', enabled: true, acknowledged: Object.fromEntries([...workspaceRecords(seed)].map(([key, record]) => [key, JSON.stringify(record)])), pending: {} };
  let watches = 0; const batches = [];
  const cloud = { device: 'A', status: async () => ({ user: { uid: 'test-user', email: 'fixture@example.com' } }),
    watch: async () => { watches++; return {}; }, unwatch: async () => ({}), onChange: () => () => {},
    uploadWorkspace: async records => { batches.push(records); return { uploaded: records.map(record => record.operationId), queued: true }; } };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  await new Promise(resolve => setTimeout(resolve, 100));
  Object.defineProperty(app.window.navigator, 'onLine', { configurable: true, value: false });
  app.window.dispatchEvent(new app.window.Event('offline'));
  app.document.querySelector('[data-action="new"]').click();
  const form = app.document.querySelector('#form'); form.elements.title.value = 'Offline SDK task';
  form.dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.ok(batches.flat().some(record => record.data?.value?.title === 'Offline SDK task'));
  Object.defineProperty(app.window.navigator, 'onLine', { configurable: true, value: true });
  app.window.dispatchEvent(new app.window.Event('online'));
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(watches, 1); assert.deepEqual(app.errors.map(error => error.message), []);
});

test('cloud-enabled offline timers start, pause and log once without a server round trip', async t => {
  for (const cachedOffline of [false, true]) {
    const seed = initialState();
    seed.quests.push({ id: 'offline-focus', title: 'Offline focus fixture', target: 25, focus: 0, completed: null });
    seed.cloudWorkspaceSync = { uid: 'test-user', enabled: true, acknowledged: Object.fromEntries([...workspaceRecords(seed)].map(([key, record]) => [key, JSON.stringify(record)])), pending: {} };
    const batches = []; let commands = 0, change;
    const cloud = { preview: false, device: 'A', status: async () => ({ user: { uid: 'test-user', email: 'fixture@example.com' } }),
      watch: async () => ({}), unwatch: async () => ({}), onChange: callback => { change = callback; return () => {}; },
      getLiveTimer: async () => ({ timer: null, version: null }),
      commandLiveTimer: async command => { commands++; return { ...require('../src/domain/live-timer').liveTimerTransition({ timer: null }, 'start', command, Date.now(), () => 'reconnected-timer'), version: 'online-version' }; },
      uploadWorkspace: async records => { batches.push(...records); return { uploaded: records.map(record => record.operationId), queued: true }; } };
    const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
    const { window, document } = app, ctx = window.wayfarerWorkspace;
    if (cachedOffline) {
      change({ kind: 'workspace', uid: 'test-user', records: [], fromCache: true });
      await new Promise(resolve => setTimeout(resolve, 30));
    } else {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
      window.dispatchEvent(new window.Event('offline'));
    }
    document.querySelector('[data-action="focus"][data-id="offline-focus"]').click();
    assert.equal(app.saved().timer?.quest, 'offline-focus');
    assert.equal(Boolean(app.saved().timer?.shared), false);
    ctx.state.timer.started -= 5000;
    document.querySelector('[data-action="pause"]').click();
    const history = app.saved().sessions.filter(session => session.quest === 'offline-focus');
    assert.equal(history.length, 1); assert.ok(history[0].duration >= 5000);
    document.querySelector('[data-action="stop"]').click();
    const offer = ctx.breakOffer();
    app.toggleTimer({ breakReady: true, created: offer.created });
    assert.equal(app.saved().timer?.mode, 'rest');
    assert.equal(Boolean(app.saved().timer?.shared), false);
    app.toggleTimer({ ...app.saved().timer });
    assert.equal(app.saved().timer.started, null);
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
    window.dispatchEvent(new window.Event('online'));
    change({ kind: 'workspace', uid: 'test-user', records: [], fromCache: false });
    change({ kind: 'timer', uid: 'test-user' });
    await new Promise(resolve => setTimeout(resolve, 80));
    assert.equal(app.saved().timer.started, null);
    document.querySelector('[data-action="resume"]').click();
    assert.ok(app.saved().timer.started); assert.equal(commands, 0);
    document.querySelector('[data-action="pause"]').click();
    document.querySelector('[data-action="stop"]').click();
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.equal(app.saved().timer, null);
    const uploaded = batches.filter(record => record.kind === 'session');
    assert.ok(uploaded.some(record => record.data.value.start === history[0].start));
    assert.equal(app.saved().sessions.filter(session => session.start === history[0].start).length, 1);
    document.querySelector('[data-action="rest"]').click();
    await new Promise(resolve => setTimeout(resolve, 40));
    // Reconnected starts return to the shared timer path.
    assert.equal(commands, 1);
    assert.deepEqual(app.errors.map(error => error.message), []);
  }
});

test('account form handles SDK exceptions and successful sign-in without storing the password', async t => {
  const cloud = { device: 'A', status: async () => ({ user: null }), onChange: () => () => {},
    signIn: async () => { throw Error('Sign-in failed. Check your email and password.'); } };
  const app = await openWorkspace(initialState(), cloud); t.after(() => app.dom.window.close());
  app.document.querySelector('[data-page="settings"]').click();
  const submit = () => {
    const form = app.document.querySelector('#cloud-sign-in-form');
    form.elements.email.value = 'fixture@example.com'; form.elements.password.value = 'sdk-pass-fixture';
    form.dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  };
  submit(); await new Promise(resolve => setTimeout(resolve, 40));
  assert.match(app.document.querySelector('#cloud-account-status').textContent, /Check your email and password/);
  cloud.signIn = async () => ({ user: { uid: 'test-user', email: 'fixture@example.com' } });
  submit(); await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(app.document.querySelector('.cloud-identity strong').textContent, 'fixture@example.com');
  assert.equal(JSON.stringify(app.saved()).includes('sdk-pass-fixture'), false);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('a shared timer arriving before its task is adopted when the task snapshot arrives', async t => {
  const seed = initialState();
  seed.cloudWorkspaceSync = { uid: 'test-user', enabled: true, acknowledged: Object.fromEntries([...workspaceRecords(seed)].map(([key, record]) => [key, JSON.stringify(record)])), pending: {} };
  const snapshot = { ...require('../src/domain/live-timer').liveTimerTransition({ timer: null }, 'start',
    { mode: 'focus', quest: 'late-task', duration: 60000 }, Date.now(), () => 'shared-order-test'), version: 'version-1' };
  let change;
  const cloud = { device: 'A', status: async () => ({ user: { uid: 'test-user', email: 'fixture@example.com' } }),
    watch: async () => ({}), unwatch: async () => ({}), onChange: callback => { change = callback; return () => {}; },
    getLiveTimer: async () => snapshot,
    uploadWorkspace: async records => ({ uploaded: records.map(record => record.operationId), queued: true }) };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  await new Promise(resolve => setTimeout(resolve, 100));
  change({ kind: 'timer', uid: 'test-user' });
  await new Promise(resolve => setTimeout(resolve, 50)); assert.equal(app.saved().timer, null);
  const remote = initialState(); remote.quests.push({ id: 'late-task', title: 'Late task', target: 25, focus: 0, completed: null });
  change({ kind: 'workspace', uid: 'test-user', records: [...workspaceRecords(remote).values()].filter(record => record.kind === 'task') });
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal(app.saved().timer?.quest, 'late-task'); assert.equal(app.saved().timer?.shared, true);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('startup reconciles the local dirty file before opening the live query', async t => {
  const seed = initialState();
  seed.cloudWorkspaceSync = { uid: 'test-user', enabled: true, acknowledged: Object.fromEntries([...workspaceRecords(seed)].map(([key, record]) => [key, JSON.stringify(record)])), pending: {} };
  seed.projects.push({ id: 'handoff-project', name: 'Old local edit' });
  require('../src/domain/workspace-sync').captureWorkspaceSync(seed, require('node:crypto').randomUUID);
  const incoming = { id: require('../src/domain/workspace-sync').workspaceKey('project', 'handoff-project'), kind: 'project', key: 'handoff-project', data: { value: { id: 'handoff-project', name: 'Newer remote edit' } } };
  const order = []; let change;
  const cloud = { device: 'A', status: async () => ({ user: { uid: 'test-user', email: 'fixture@example.com' } }),
    onChange: callback => { change = callback; return () => {}; }, unwatch: async () => ({}),
    uploadWorkspace: async records => { order.push('cache-handoff'); return { uploaded: records.map(record => record.operationId), queued: true }; },
    watch: async () => { order.push('watch'); queueMicrotask(() => change({ kind: 'workspace', uid: 'test-user', records: [incoming] })); return {}; } };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  await new Promise(resolve => setTimeout(resolve, 350));
  assert.ok(order.indexOf('cache-handoff') >= 0 && order.indexOf('cache-handoff') < order.indexOf('watch'));
  assert.equal(app.saved().projects.find(project => project.id === 'handoff-project').name, 'Newer remote edit');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('habit view switches keep the React content mounted and checkmarks editable', async t => {
  const seed = initialState(), date = require('../src/domain/game').dateKey(Date.now());
  const month = date.slice(0, 7);
  seed.habitMonths[month] = [{ id: 'habit-switch', name: 'Read daily', checked: {} }];
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  app.document.querySelector('[data-page="habits"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  for (const view of ['table', 'heatmap', 'table', 'heatmap', 'table']) {
    app.document.querySelector(`[data-habit-action="${view}"]`).click();
    await new Promise(resolve => setTimeout(resolve, 10));
    const body = app.document.querySelector('.habit-view-body');
    assert.ok(body, view + ' content stays mounted after the animation');
    assert.notEqual(body.getAttribute('aria-hidden'), 'true');
    assert.notEqual(body.inert, true);
    assert.ok(body.querySelector('[data-habit-check="habit-switch"]'));
    assert.equal(Boolean(body.querySelector('.habits-table')), view === 'table');
  }
  app.document.querySelector(`[data-habit-check="habit-switch"][data-day="${date}"]`).click();
  assert.equal(app.saved().habitMonths[month][0].checked[date], true);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('recurring task creation after cutoff uses the calendar date and appears at its timeline time', async t => {
  const seed = initialState(); seed.settings.cutoff = '06:00';
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { window, document } = app, ctx = window.wayfarerWorkspace;
  const now = +new Date(new Date().setHours(12, 0, 0, 0));
  const date = require('../src/domain/game').dateKey(now);
  window.Date.now = () => now;
  ctx.newQuest('today', '', null, true);
  const form = document.querySelector('#form');
  form.elements.title.value = 'Daily reading @3pm';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  const task = app.saved().quests.find(task => task.plannedDate === date);
  assert.ok(task); assert.equal(task.reminderTime, '15:00');
  assert.equal(app.saved().recurringQuests[0].startDate, date);
  ctx.state.settings.questView = 'timeline'; ctx.state.settings.timelineMode = 'day';
  ctx.page = 'quests'; ctx.plannerDate = date; ctx.render(now);
  const block = document.querySelector(`[data-planner-block="primary:${task.id}"]`);
  assert.ok(block); assert.equal(block.dataset.start, '900');
  assert.match(block.textContent, /Daily reading/);
  assert.equal(block.style.top, '1320px');
  ctx.plannerDrag = { block: block.dataset.plannerBlock, offset: 0 };
  const track = document.querySelector('.planner-track');
  track.getBoundingClientRect = () => ({ top: 0 });
  assert.equal(ctx.plannerDropSlot(track, 88 * 16).start, 960);
  track.dispatchEvent(new window.MouseEvent('drop', { bubbles: true, cancelable: true, clientY: 88 * 16 }));
  assert.equal(app.saved().quests.find(quest => quest.id === task.id).reminderTime, '16:00');
  ctx.plannerDrag = undefined;
  ctx.setTaskScheduleTime(ctx.byId(ctx.state.quests, task.id), ''); ctx.save(); ctx.render(now);
  assert.equal(document.querySelector(`[data-planner-block="primary:${task.id}"]`), null);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('journal snapshot sums project focus and displays broken legacy times without modifying the entry', async t => {
  const seed = initialState();
  const { dateKey } = require('../src/domain/game');
  const date = dateKey(Date.now()), start = +new Date(date + 'T01:00:00');
  seed.projects.push({ id: 'journal-project', name: 'Design' });
  seed.quests.push(...['one', 'two', 'other'].map(id => ({ id, title: id, target: 25, completed: null, focus: 0, project: id === 'other' ? null : 'journal-project' })));
  seed.sessions = [
    { quest: 'one', project: 'journal-project', mode: 'focus', start, duration: 60 * 60000 },
    { quest: 'two', project: 'journal-project', mode: 'focus', start: start + 3600000, duration: 30 * 60000 },
    { quest: 'other', project: null, mode: 'focus', start: start + 5400000, duration: 15 * 60000 },
    { quest: null, mode: 'rest', start, duration: 10 * 60000 },
  ];
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { window, document } = app, ctx = window.wayfarerWorkspace;
  const block = ctx.makeJournalSnapshot(date);
  assert.deepEqual(JSON.parse(JSON.stringify(block.snapshot.projects)), [{ name: 'Design', time: '1h 30m' }, { name: 'Unassigned', time: '15m' }]);
  assert.equal(block.snapshot.focus, '1h 45m');
  block.snapshot.projects.forEach(project => { project.time = 'NaNm'; });
  block.snapshot.projects.push({ name: 'No remaining history', time: 'NaNm' });
  ctx.state.journalBlocks ??= {};
  ctx.state.journalBlocks[date] = [block]; ctx.save();
  const captured = JSON.stringify(ctx.state.journalBlocks[date]);
  ctx.page = 'journal'; ctx.journalDay = date; ctx.render();
  const card = document.querySelector('.journal-snapshot-card');
  assert.ok(card); assert.match(card.textContent, /Design.*1h 30m/s);
  assert.match(card.textContent, /Unassigned.*15m/s);
  assert.match(card.textContent, /Time unavailable/); assert.ok(!card.textContent.includes('NaNm'));
  assert.equal(JSON.stringify(ctx.state.journalBlocks[date]), captured);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('deleting and inserting a journal snapshot captures newly completed tasks while restore preserves the original', async t => {
  const { dateKey, complete } = require('../src/domain/game');
  const now = Date.now(), date = dateKey(now);
  const seed = initialState();
  seed.quests.push({ id: 'snapshot-task', title: 'Snapshot completion check', target: 25, focus: 0, completed: null, plannedDate: date });
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app, ctx = window.wayfarerWorkspace;
  ctx.page = 'journal'; ctx.journalDay = date; ctx.render();
  const insert = () => document.querySelector('[data-editor="day-snapshot"]').click();
  const remove = () => {
    document.querySelector('.document-kind-snapshot [data-editor="menu"]').click();
    document.querySelector('[data-editor="remove"]').click();
  };
  insert();
  const original = ctx.journalDocumentBlocks().find(block => block.type === 'snapshot');
  assert.equal(original.snapshot.completed, 0);
  complete(ctx.state, ctx.state.quests.find(task => task.id === 'snapshot-task'), now);
  ctx.save(); ctx.render();
  assert.equal(original.snapshot.completed, 0);
  remove();
  document.querySelector('[data-editor="restore"]').click();
  assert.equal(ctx.journalDocumentBlocks().find(block => block.type === 'snapshot').snapshot.completed, 0);
  remove(); insert();
  const refreshed = ctx.journalDocumentBlocks().find(block => block.type === 'snapshot');
  assert.notEqual(refreshed.id, original.id);
  assert.equal(refreshed.snapshot.completed, 1);
  assert.equal(refreshed.snapshot.taskList[0].done, true);
  assert.match(document.querySelector('.journal-snapshot-card').textContent, /Done.*Snapshot completion check/s);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('journal drafts stay local across background saves and recover after reopening', async t => {
  const date = require('../src/domain/game').dateKey(Date.now()), seed = initialState(), recovery = new Map();
  seed.journal = { [date]: 'Original entry' };
  seed.journalTitles = { [date]: 'Original title' };
  const app = await openWorkspace(seed, null, recovery); t.after(() => app.dom.window.close());
  const { document, window } = app, ctx = window.wayfarerWorkspace;
  ctx.page = 'journal'; ctx.journalDay = date; ctx.render();
  let events = 0; window.addEventListener('wayfarer-state-saved', () => events++);
  const title = document.querySelector('#journal-page-title'); title.value = 'Draft title'; title.dispatchEvent(new window.Event('input', { bubbles: true }));
  const editor = document.querySelector('[data-block-text]'); editor.textContent = 'Draft words'; editor.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(events, 0);
  assert.equal(ctx.state.journal[date], 'Original entry');
  ctx.save();
  assert.equal(app.saved().journalTitles[date], 'Original title');
  assert.equal(app.saved().journal[date], 'Original entry');
  assert.equal(recovery.size, 1);
  const reopened = await openWorkspace(app.saved(), null, recovery); t.after(() => reopened.dom.window.close());
  const next = reopened.window.wayfarerWorkspace; next.page = 'journal'; next.journalDay = date; next.render();
  assert.equal(reopened.document.querySelector('#journal-page-title').value, 'Draft title');
  assert.match(reopened.document.querySelector('[data-block-text]').textContent, /Draft words/);
  const originalSave = reopened.window.wayfarerProgress.save; reopened.window.wayfarerProgress.save = () => false;
  reopened.document.querySelector('[data-journal="save"]').click();
  assert.equal(next.state.journal[date], 'Original entry');
  assert.match(reopened.document.querySelector('#journal-save-state').textContent, /Could not save/);
  assert.equal(recovery.size, 1);
  reopened.window.wayfarerProgress.save = originalSave;
  reopened.document.querySelector('#journal-page-title').dispatchEvent(new reopened.window.KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }));
  assert.equal(reopened.saved().journalTitles[date], 'Draft title');
  assert.equal(reopened.saved().journal[date], 'Draft words');
  assert.equal(recovery.size, 0);
  assert.deepEqual([...app.errors, ...reopened.errors].map(error => error.message), []);
});

test('journal snapshot counts previously completed and historically finished listed tasks', async t => {
  const date = '2026-12-02', seed = initialState();
  seed.quests.push({ id:'planning',title:'Planning',target:25,focus:0,completed:+new Date('2026-12-01T11:00:00') },
    { id:'later',title:'Completed later',target:25,focus:0,completed:+new Date('2026-12-03T11:00:00') });
  seed.days[date] = { due:+new Date('2026-12-02T06:00:00'),quests:['planning','later'],settled:true,outcomes:[{id:'planning',finished:true},{id:'later',finished:false}] };
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const snapshot = app.window.wayfarerWorkspace.makeJournalSnapshot(date).snapshot;
  assert.equal(snapshot.completed,1);
  assert.equal(snapshot.tasks,2);
  assert.deepEqual(Array.from(snapshot.taskList,task=>task.done),[true,false]);
});

test('journal date changes display the correct title after editing another day', async t => {
  const { dateKey } = require('../src/domain/game');
  const today = dateKey(Date.now()), prior = dateKey(new Date(new Date().setDate(new Date().getDate() - 1)));
  const seed = initialState();
  seed.journalTitles = { [today]: 'Today title', [prior]: 'Prior title' };
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="journal"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const title = document.querySelector('#journal-page-title');
  title.value = 'Edited today'; title.dispatchEvent(new window.Event('input', { bubbles: true }));
  document.querySelector(`[data-journal="open"][data-key="${prior}"]`).click();
  assert.equal(document.querySelector('#journal-page-title').value, 'Edited today');
  document.querySelector('.unsaved-dialog button').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  document.querySelector(`[data-journal="open"][data-key="${prior}"]`).click();
  document.querySelector('.unsaved-dialog .primary').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(document.querySelector('#journal-page-title').value, 'Prior title');
  const priorTitle = document.querySelector('#journal-page-title');
  priorTitle.value = 'Edited prior'; priorTitle.dispatchEvent(new window.Event('input', { bubbles: true }));
  document.querySelector('[data-journal="today"]').click();
  document.querySelector('.unsaved-dialog .primary').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(document.querySelector('#journal-page-title').value, 'Edited today');
  assert.equal(app.saved().journalTitles[prior], 'Edited prior');
  assert.equal(app.saved().journalTitles[today], 'Edited today');
  document.querySelector('[data-journal="save"]').click();
  document.querySelector(`[data-journal="open"][data-key="${prior}"]`).click();
  document.querySelector('[data-journal="save"]').click();
  assert.equal(app.saved().journalTitles[prior], 'Edited prior');
  assert.equal(app.saved().journalTitles[today], 'Edited today');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('habit month picker follows navigation after a manually chosen month', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="habits"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const picker = document.querySelector('#habit-month-picker');
  picker.value = '2025-12'; picker.dispatchEvent(new window.Event('change', { bubbles: true }));
  document.querySelector('[data-habit-action="next"]').click();
  assert.equal(document.querySelector('#habit-month-picker').value, '2026-01');
  document.querySelector('[data-habit-action="previous"]').click();
  assert.equal(document.querySelector('#habit-month-picker').value, '2025-12');
  document.querySelector('[data-habit-action="current"]').click();
  assert.equal(document.querySelector('#habit-month-picker').value, require('../src/domain/game').dateKey(Date.now()).slice(0, 7));
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('journal recovery draft preserves the text node and caret while typing', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="journal"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const editor = document.querySelector('[data-block-text]');
  editor.focus(); editor.textContent = 'Writing a journal';
  const text = editor.firstChild, selection = window.getSelection();
  const range = document.createRange(); range.setStart(text, 7); range.collapse(true);
  selection.removeAllRanges(); selection.addRange(range);
  editor.dispatchEvent(new window.Event('input', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(editor.firstChild, text, 'autosave must not replace the active text node');
  assert.equal(selection.anchorNode, text);
  assert.equal(selection.anchorOffset, 7);
  assert.equal(document.activeElement, editor);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('Backspace removes an empty journal block in one press and preserves neighboring text',async t=>{
  const date=require('../src/domain/game').dateKey(Date.now());
  for(const type of ['heading','text','quote']){
    const seed=initialState();seed.journalBlocks={[date]:[{id:'first',type:'text',text:'Keep this',html:'<p>Keep this</p>'},{id:'empty',type,text:'',html:'<p><br></p>'},{id:'last',type:'text',text:'Last block'}]};
    const app=await openWorkspace(seed);t.after(()=>app.dom.window.close());const ctx=app.window.wayfarerWorkspace;ctx.page='journal';ctx.journalDay=date;ctx.render();
    const editor=app.document.querySelector('[data-block-text="empty"]');ctx.placeJournalCaret(editor,0);editor.dispatchEvent(new app.window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));
    assert.deepEqual(Array.from(ctx.journalDocumentBlocks(),b=>b.id),['first','last']);assert.equal(app.document.activeElement.dataset.blockText,'first');const caret=app.document.createRange();caret.selectNodeContents(app.document.activeElement);caret.setEnd(app.window.getSelection().anchorNode,app.window.getSelection().anchorOffset);assert.equal(caret.toString(),'Keep this');assert.equal(ctx.journalDocumentBlocks()[0].text,'Keep this');
    assert.equal(app.saved().journalBlocks[date].length,3);app.document.querySelector('[data-journal="save"]').click();assert.equal(app.saved().journalBlocks[date].length,2);assert.deepEqual(app.errors.map(e=>e.message),[]);
  }
});

test('Backspace on the sole empty heading leaves one writable text block',async t=>{
  const date=require('../src/domain/game').dateKey(Date.now()),seed=initialState();seed.journalBlocks={[date]:[{id:'only',type:'heading',text:''}]};
  const app=await openWorkspace(seed);t.after(()=>app.dom.window.close());const ctx=app.window.wayfarerWorkspace;ctx.page='journal';ctx.journalDay=date;ctx.render();
  let editor=app.document.querySelector('[data-block-text]');ctx.placeJournalCaret(editor,0);editor.dispatchEvent(new app.window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));
  assert.equal(ctx.journalDocumentBlocks().length,1);assert.equal(ctx.journalDocumentBlocks()[0].type,'text');editor=app.document.querySelector('[data-block-text]');ctx.placeJournalCaret(editor,0);editor.dispatchEvent(new app.window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));assert.equal(ctx.journalDocumentBlocks().length,1);
});

test('journal block formatting keeps one editor per block after repeated refreshes', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="journal"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const editor = document.querySelector('[data-block-text]');
  editor.focus(); editor.textContent = '# ';
  editor.dispatchEvent(new window.Event('input', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 10));
  for (let i = 0; i < 3; i++) {
    window.wayfarerWorkspace.refreshJournalEditor('draft');
    assert.equal(document.querySelectorAll('[data-block-text="draft"]').length, 1);
    assert.equal(document.querySelectorAll('[data-document-block="draft"]').length, 1);
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('journal calendar previews do not duplicate as the title changes', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="journal"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const today = require('../src/domain/game').dateKey(Date.now());
  for (const value of ['First title', 'Second title', 'Final title']) {
    const title = document.querySelector('#journal-page-title');
    title.value = value; title.dispatchEvent(new window.Event('input', { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 5));
    document.querySelector('[data-journal="save"]').click();
    const cell = document.querySelector(`.calendar-day[data-key="${today}"]`);
    assert.equal(cell.querySelectorAll('.calendar-number').length, 1);
    assert.equal(cell.querySelectorAll('.calendar-preview').length, 1);
    assert.equal(cell.querySelector('.calendar-preview').textContent, value);
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('alarm toggle and deletion never duplicate or resurrect alarm cards', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="clock-tools"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  document.querySelector('[data-action="clock-view"][data-id="alarms"]').click();
  document.querySelector('[data-action="clock-add-alarm"]').click();
  const form = document.querySelector('#form');
  form.elements.label.value = 'Audit alarm';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(document.querySelectorAll('.clock-alarm').length, 1);
  for (let i = 0; i < 3; i++) {
    document.querySelector('[data-action="clock-toggle-alarm"]').click();
    assert.equal(document.querySelectorAll('.clock-alarm').length, 1);
  }
  document.querySelector('[data-action="clock-delete-alarm"]').click();
  assert.equal(document.querySelectorAll('.clock-alarm').length, 0);
  window.wayfarerWorkspace.render();
  assert.equal(document.querySelectorAll('.clock-alarm').length, 0);
  assert.equal(app.saved().clock.alarms.length, 0);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('task and clock switches preserve visible content across repeated navigation', async t => {
  const seed = initialState(), date = require('../src/domain/game').dateKey(Date.now());
  seed.quests.push({ id: 'switch-task', title: 'Visible across task views', target: 25, focus: 0, completed: null, plannedDate: date });
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  for (let cycle = 0; cycle < 3; cycle++) {
    document.querySelector('[data-page="quests"]').click();
    await new Promise(resolve => setTimeout(resolve, 15));
    for (const view of ['list', 'calendar', 'timeline', 'kanban']) {
      document.querySelector(`[data-qv-view="${view}"]`).click();
      await new Promise(resolve => setTimeout(resolve, 10));
      const body = document.querySelector('.task-view-body');
      assert.ok(body, view);
      assert.notEqual(body.getAttribute('aria-hidden'), 'true');
      assert.notEqual(body.inert, true);
      assert.match(body.textContent, /Visible across task views/);
    }
    document.querySelector('[data-page="clock-tools"]').click();
    await new Promise(resolve => setTimeout(resolve, 15));
    for (const view of ['timer', 'stopwatch', 'alarms', 'local']) {
      document.querySelector(`[data-action="clock-view"][data-id="${view}"]`).click();
      window.wayfarerWorkspace.render();
      const visible = [...document.querySelectorAll('[data-clock-panel]')].filter(panel => !panel.hidden);
      assert.deepEqual(visible.map(panel => panel.dataset.clockPanel), [view]);
      assert.equal(document.querySelector(`[data-action="clock-view"][data-id="${view}"]`).getAttribute('aria-pressed'), 'true');
    }
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('notification rows survive marking read and refresh when a new alert arrives', async t => {
  const seed = initialState();
  seed.notifications = Array.from({ length: 90 }, (_, i) => ({ title: 'Saved alert ' + i, body: '', at: Date.now() - i * 60000, read: false }));
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="notifications"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  assert.ok(document.querySelectorAll('.history-entry').length > 0);
  document.querySelector('[data-action="mark-notifications-read"]').click();
  assert.ok(document.querySelectorAll('.history-entry').length > 0, 'marking read keeps history visible');
  assert.equal(document.querySelectorAll('.notification-item.is-unread').length, 0);
  window.wayfarerWorkspace.recordNotification('New live alert');
  assert.match(document.querySelector('[data-history-rows]').textContent, /New live alert/);
  assert.ok(document.querySelectorAll('.history-entry').length <= 20);
  const panel = document.querySelector('[data-history-scroll="notifications"]');
  panel.scrollTop = 4000; panel.dispatchEvent(new window.Event('scroll'));
  assert.ok(Number(panel.querySelector('[role="listitem"]').getAttribute('aria-posinset')) > 1, 'scroll alone loads later history entries');
  window.wayfarerWorkspace.render();
  assert.ok(document.querySelectorAll('.history-entry').length > 0, 'refresh keeps a scrolled history visible');
  assert.ok(document.querySelectorAll('.history-entry').length <= 20);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('upcoming reminders use bounded history rows and remain accessible beyond the first twenty', async t => {
  const seed=initialState();
  seed.quests=Array.from({length:100},(_,i)=>({id:'upcoming-'+i,title:'Upcoming task '+i,target:25,focus:0,completed:null,plannedDate:'2030-01-01',reminderTime:'12:00'}));
  const app=await openWorkspace(seed);t.after(()=>app.dom.window.close());
  app.document.querySelector('[data-page="notifications"]').click();
  await new Promise(resolve=>setTimeout(resolve,20));
  const panel=app.document.querySelector('[data-history-scroll="upcoming-notifications"]');
  assert.ok(panel);assert.equal(panel.querySelectorAll('.history-entry').length,20);
  assert.equal(panel.querySelector('[role="listitem"]').getAttribute('aria-setsize'),'100');
  panel.scrollTop=96*99;panel.dispatchEvent(new app.window.Event('scroll'));
  assert.match(panel.textContent,/Upcoming task 99/,'scroll alone reaches the last reminder');
  app.window.wayfarerWorkspace.render();
  assert.ok(panel.querySelectorAll('.history-entry').length<=20);assert.match(panel.textContent,/Upcoming task 99/);
  panel.querySelector('[data-id="upcoming-99"]').click();
  assert.match(app.document.querySelector('#dialog').textContent,/Upcoming task 99/);
  assert.deepEqual(app.errors.map(error=>error.message),[]);
});

test('clearing task filters clears the displayed search and restores results', async t => {
  const seed = initialState();
  seed.quests.push({ id: 'qa-search', title: 'Visible task', target: 25, focus: 0, completed: null });
  const app = await openWorkspace(seed); t.after(() => app.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="quests"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  const search = document.querySelector('#quest-search');
  search.value = 'nomatch';
  search.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(document.querySelector('#quest-search').value, 'nomatch');
  document.querySelector('[data-qv-clear]').click();
  assert.equal(document.querySelector('#quest-search').value, '');
  assert.equal(document.querySelector('[data-qv-clear]').disabled, true);
  assert.match(document.querySelector('#view').textContent, /Visible task/);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('ending a paused focus interval reports an early end and keeps the break action', async t => {
  const seed = initialState();
  seed.quests.push({ id: 'qa-focus', title: 'QA focus', target: 25, focus: 2000, completed: null });
  seed.timer = { quest: 'qa-focus', mode: 'focus', started: null, created: Date.now() - 2000, remaining: 25 * 60000 - 2000, duration: 25 * 60000 };
  const app = await openWorkspace(seed); t.after(() => app.window.close());
  app.document.querySelector('[data-action="stop"]').click();
  const card = app.document.querySelector('.timer-card');
  assert.match(card.textContent, /Focus ended early/);
  assert.doesNotMatch(card.textContent, /Focus complete/);
  assert.ok(card.querySelector('[data-action="rest"]'));
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('idle countdown previews input changes before Start', async t => {
  const app = await openWorkspace(); t.after(() => app.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="clock-tools"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  document.querySelector('[data-action="clock-view"][data-id="timer"]').click();
  const form = document.querySelector('#clock-timer-form');
  form.elements.minutes.value = '0';
  form.elements.minutes.dispatchEvent(new window.Event('input', { bubbles: true }));
  form.elements.seconds.value = '3';
  form.elements.seconds.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(document.querySelector('#clock-countdown').textContent, '00:00:03');
  assert.equal(app.saved().clock?.timer.duration ?? 300000, 300000);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('journal Open page scrolls to the editor and sub-minute focus is consistent', async t => {
  const seed = initialState();
  seed.sessions.push({ id: 'qa-short-focus', mode: 'focus', quest: null, start: Date.now() - 4000, duration: 2000 });
  const app = await openWorkspace(seed); t.after(() => app.window.close());
  const { document, window } = app;
  assert.equal(document.querySelector('.overview-logged strong').textContent, '<1 min');
  let scrolled = null;
  window.HTMLElement.prototype.scrollIntoView = function () { scrolled = this.id; };
  document.querySelector('[data-page="journal"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  document.querySelector('[data-journal="focus"]').click();
  assert.equal(scrolled, 'journal-entry');
  assert.equal(document.activeElement.id, 'journal-page-title');
  assert.match(document.querySelector('.snapshot-stats').textContent, /<1 min/);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('restoring an archived Today task returns it to Today', async t => {
  const { dateKey } = require('../src/domain/game');
  const today = dateKey(Date.now());
  const seed = initialState();
  seed.quests.push({ id: 'qa-archive', title: 'Archive and restore', target: 25, focus: 0, completed: null });
  seed.days[today] = { due: Date.now() + 86400000, quests: ['qa-archive'], settled: false };
  const app = await openWorkspace(seed); t.after(() => app.window.close());
  const { document } = app;
  document.querySelector('[data-page="quests"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  document.querySelector('[data-action="quest-details"][data-id="qa-archive"]').click();
  document.querySelector('[data-action="edit-task-details"]').click();
  document.querySelector('[data-action="archive-task"]').click();
  assert.equal(app.saved().days[today].quests.includes('qa-archive'), false);
  document.querySelector('[data-action="archived-tasks"]').click();
  document.querySelector('[data-action="restore-task"][data-id="qa-archive"]').click();
  assert.equal(app.saved().days[today].quests.includes('qa-archive'), true);
  assert.equal(app.saved().quests.find(task => task.id === 'qa-archive').archivedAt, undefined);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('backup list uses task wording and singular journal page', async t => {
  const app = await openWorkspace(); t.after(() => app.window.close());
  const { document, window } = app;
  window.wayfarerProgress.backups = async () => ({ backups: [{ id: `backup_daily_${Date.now()}`, reason: 'daily', quests: 1, journals: 1 }] });
  document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  document.querySelector('[data-priority="backups"]').click();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.match(document.querySelector('.backup-list').textContent, /1 task · 1 journal page/);
  assert.doesNotMatch(document.querySelector('.backup-list').textContent, /quest/);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('report filters refresh history rows even when the scroll window is unchanged', async t => {
  const seed = initialState();
  seed.projects.push({ id: 'filter-project', name: 'Filter project' });
  seed.quests.push({ id: 'filter-task', title: 'Filtered focus task', target: 25, focus: 60000, completed: null, project: 'filter-project' });
  seed.sessions.push({ quest: 'filter-task', project: 'filter-project', mode: 'focus', start: Date.now() - 60000, duration: 60000 });
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="history"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  for (const project of ['filter-project', '', 'filter-project']) {
    const filter = document.querySelector('[data-report="project"]');
    filter.value = project; filter.dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.match(document.querySelector('[data-history="sessions"] [data-history-rows]').textContent, /Filtered focus task/);
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('report chart keeps one scroll handler after repeated filter renders', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="history"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  const ctx = window.wayfarerWorkspace;
  ctx.reportFilters = { preset: 'custom', from: '2025-01-01', through: '2025-12-31', project: '' };
  const panel = document.querySelector('.report-chart-scroll');
  Object.defineProperty(panel, 'clientWidth', { value: 700 });
  for (let i = 0; i < 4; i++) ctx.render();
  const svg = panel.querySelector('svg'), original = ctx.regions.render;
  let redraws = 0;
  ctx.regions.render = (target, content) => { if (target === svg) redraws++; return original(target, content); };
  panel.scrollLeft = 1600; panel.dispatchEvent(new window.Event('scroll'));
  assert.equal(redraws, 1, 'one scroll must draw one visible chart slice');
  assert.ok(svg.querySelectorAll('.report-bucket').length < 60);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('Time by task loads more rows as its list scrolls', async t => {
  const seed = initialState(), start = +new Date('2026-12-05T08:00:00');
  for (let i = 0; i < 30; i++) {
    seed.quests.push({ id: `report-task-${i}`, title: `Report task ${i}`, project: null, target: 25, completed: null });
    seed.sessions.push({ id: `report-session-${i}`, mode: 'focus', quest: `report-task-${i}`, start: start + i * 60000, duration: 60000 });
  }
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="history"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  window.wayfarerWorkspace.reportFilters = { preset: 'custom', from: '2026-12-05', through: '2026-12-05', project: '' };
  window.wayfarerWorkspace.render();
  await new Promise(resolve => setTimeout(resolve, 10));
  const list = document.querySelector('.report-task-scroll');
  assert.equal(list.querySelectorAll('.task-time').length, 12);
  Object.defineProperties(list, { clientHeight: { value: 200 }, scrollHeight: { value: 800 } });
  list.scrollTop = 700; list.dispatchEvent(new window.Event('scroll'));
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(list.querySelectorAll('.task-time').length, 24);
  list.dispatchEvent(new window.Event('scroll'));
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(list.querySelectorAll('.task-time').length, 30);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('populated React screens render task text, habits and project charts without serialized elements', async t => {
  const seed = initialState();
  const now = Date.now(), date = require('../src/domain/game').dateKey(now);
  seed.projects.push({ id: 'project-a', name: 'Study & practice' });
  seed.quests.push({ id: 'task-a', title: 'Read <notes> & practise', description: 'A "quoted" description', project: 'project-a', target: 25, focus: 60000, completed: null, plannedDate: date });
  seed.sessions.push({ quest: 'task-a', project: 'project-a', mode: 'focus', start: now - 60000, duration: 60000 });
  seed.habitMonths[date.slice(0, 7)] = [{ id: 'habit-a', name: 'Read & learn', checked: {} }];
  seed.notifications = [{ title: 'Test alert', body: 'A <literal> message', at: now, read: false }];
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  for (const page of ['camp', 'quests', 'habits', 'history', 'notifications', 'settings']) {
    app.document.querySelector(`[data-page="${page}"]`).click();
    await new Promise(resolve => setTimeout(resolve, 15));
    assert.ok(app.document.querySelector('#view').textContent.trim(), page);
    assert.ok(!app.document.querySelector('#view').textContent.includes('[object Object]'), page);
    assert.equal(app.document.querySelector('#view notes'), null);
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('React date fields open the custom picker and preserve input behavior', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-action="new"]').click();
  const input = document.querySelector('#form [name="plannedDate"]');
  const trigger = input.nextElementSibling;
  assert.ok(trigger.classList.contains('date-field-trigger'));
  trigger.click();
  const picker = document.querySelector('.wayfarer-date-picker');
  assert.equal(picker.dataset.open, 'true');
  const choice = picker.querySelector('[data-date-value]:not(:disabled)');
  const selected = choice.dataset.dateValue;
  choice.click();
  assert.equal(input.value, selected);
  document.querySelector('#form').elements.title.value = 'Date picker task';
  document.querySelector('#form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.saved().quests.find(task => task.title === 'Date picker task').plannedDate, selected);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('modular React task details edit correctly and retain focus when another save publishes', async t => {
  const seed = initialState();
  seed.quests.push({ id: 'edit-task', title: 'Before edit', description: 'Original notes', target: 25, focus: 0, completed: null });
  const app = await openWorkspace(seed); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="quests"]').click();
  await new Promise(resolve => setTimeout(resolve, 15));
  document.querySelector('[data-action="quest-details"][data-id="edit-task"]').click();
  document.querySelector('[data-action="edit-task-details"]').click();
  const input = document.querySelector('#form').elements.title;
  input.focus(); input.value = 'After edit & notes';
  window.wayfarerWorkspace.save();
  assert.equal(document.querySelector('#form').elements.title, input);
  assert.equal(document.activeElement, input);
  assert.equal(input.value, 'After edit & notes');
  document.querySelector('#form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.saved().quests.find(task => task.id === 'edit-task').title, 'After edit & notes');
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('workspace disposal unsubscribes feature account listeners and stops local intervals', async t => {
  let subscriptions = 0, active = 0;
  const cloud = { device: 'A', status: async () => ({ user: null }),
    onChange: () => { subscriptions++; active++; return () => { active--; }; }, unwatch: async () => ({}) };
  const app = await openWorkspace(initialState(), cloud); t.after(() => app.dom.window.close());
  assert.ok(subscriptions > 0);
  app.window.wayfarerWorkspace.dispose();
  assert.equal(active, 0);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('React checkbox clicks persist form settings and repeated alarm selections', async t => {
  const app = await openWorkspace(); t.after(() => app.dom.window.close());
  const { document, window } = app;
  document.querySelector('[data-page="settings"]').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  const form = document.querySelector('#settings-form');
  const alert = form.elements.timerAlerts;
  assert.equal(alert.checked, true);
  alert.click();
  assert.equal(alert.checked, false);
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.saved().settings.timerAlerts, false);
  document.querySelector('[data-page="clock-tools"]').click();
  await new Promise(resolve => setTimeout(resolve, 10));
  document.querySelector('[data-action="clock-view"][data-id="alarms"]').click();
  document.querySelector('[data-action="clock-add-alarm"]').click();
  const alarmForm = document.querySelector('#form');
  alarmForm.elements.repeatAlarm.click();
  assert.equal(alarmForm.elements.repeatAlarm.checked, true);
  const day = alarmForm.querySelector('[name="alarmDays"]');
  day.click();
  assert.equal(day.checked, true);
  alarmForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.deepEqual(app.saved().clock.alarms[0].weekdays, [Number(day.value)]);
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('cloud account card distinguishes local, offline, pending and confirmed sync states', async t => {
  const cloud = { device: 'A', status: async () => ({ user: { uid: 'test-user', email: 'fixture@example.com' } }),
    onChange: () => () => {}, unwatch: async () => ({}), watch: async () => ({}),
    uploadWorkspace: async records => ({ uploaded: records.map(record => record.operationId) }) };
  const app = await openWorkspace(initialState(), cloud); t.after(() => app.dom.window.close());
  const ctx = app.window.wayfarerWorkspace;
  assert.equal(app.document.querySelector('.cloud-state-badge').textContent, 'Local only');
  assert.equal(app.document.querySelector('[data-cloud-task="sync"]').textContent, 'Enable cloud sync');
  ctx.cloudAccountMessage = 'You’re signed in. Your workspace is ready to sync.';
  ctx.state.cloudWorkspaceSync = { uid: 'test-user', enabled: true, pending: {}, acknowledged: Object.fromEntries([...workspaceRecords(ctx.state)].map(([key, record]) => [key, JSON.stringify(record)])) };
  for (const [status, label] of [['offline', 'Offline'], ['pending', 'Saving changes'], ['live', 'Up to date'], ['quota', 'Sync paused']]) {
    ctx.cloudConnection = status; ctx.render();
    assert.equal(app.document.querySelector('.cloud-state-badge').textContent, label);
    assert.equal(app.document.querySelector('#cloud-account-status').hidden, true);
  }
  assert.deepEqual(app.errors.map(error => error.message), []);
});

test('signing into another account never uploads a workspace bound to the previous UID', async t => {
  const seed = initialState();
  seed.quests.push({ id: 'college-task', title: 'College-only draft', target: 25, focus: 0, completed: null });
  seed.cloudWorkspaceSync = { uid: 'college', enabled: true, acknowledged: {}, pending: {} };
  let uploads = 0;
  const cloud = { device: 'A', status: async () => ({ user: { uid: 'personal', email: 'personal@example.com' } }),
    onChange: () => () => {}, unwatch: async () => ({}), uploadWorkspace: async () => { uploads++; return { uploaded: [] }; } };
  const app = await openWorkspace(seed, cloud); t.after(() => app.dom.window.close());
  await app.window.wayfarerWorkspace.runTaskSync();
  assert.equal(uploads, 0);
  assert.equal(app.saved().cloudWorkspaceSync.uid, 'college');
  assert.equal(app.document.querySelector('[data-cloud-task="sync"]'), null);
  assert.match(app.document.querySelector('#cloud-task-sync-status').textContent, /another account/);
  assert.equal(app.saved().quests[0].title, 'College-only draft');
});

test('project focus chart sums repeated projects and unassigned history into finite durations and shares', async t => {
  const seed = initialState(), now = Date.now(), minute = 60000;
  seed.projects.push({id:'chart-design',name:'Design'},{id:'chart-empty',name:'No focus project'});
  seed.quests.push(...['a','b','c','d'].map(id=>({id:'chart-'+id,title:'Chart '+id,target:25,focus:0,completed:null,project:id==='a'||id==='b'?'chart-design':null})));
  seed.sessions.push(
    {quest:'chart-a',project:'chart-design',mode:'focus',start:now-4*60*minute,duration:60*minute},
    {quest:'chart-b',project:'chart-design',mode:'focus',start:now-3*60*minute,duration:30*minute},
    {quest:'chart-c',project:null,mode:'focus',start:now-2*60*minute,duration:15*minute},
    {quest:'chart-d',project:'removed-project',mode:'focus',start:now-60*minute,duration:15*minute},
  );
  const app=await openWorkspace(seed);t.after(()=>app.dom.window.close());
  const {document,window}=app;
  document.querySelector('[data-page="history"]').click();await new Promise(resolve=>setTimeout(resolve,15));
  const chart=()=>document.querySelector('.project-focus-chart');
  const rows=[...chart().querySelectorAll('li')];
  assert.equal(rows.length,2);
  const design=rows.find(row=>row.querySelector('span').textContent==='Design'), unassigned=rows.find(row=>row.querySelector('span').textContent==='Unassigned');
  assert.match(design.querySelector('strong').textContent,/1h\s*30m/);assert.equal(design.querySelector('small').textContent,'75%');
  assert.match(unassigned.querySelector('strong').textContent,/30m/);assert.equal(unassigned.querySelector('small').textContent,'25%');
  assert.doesNotMatch(chart().textContent,/NaN|Infinity/);
  const circles=[...chart().querySelectorAll('.project-donut circle')];
  assert.equal(circles.reduce((sum,circle)=>sum+Number(circle.getAttribute('stroke-dasharray').split(' ')[0]),0),100);
  for(const circle of circles) assert.ok(Number.isFinite(Number(circle.getAttribute('stroke-dashoffset'))));
  const filter=document.querySelector('[data-report="project"]');
  filter.value='chart-design';filter.dispatchEvent(new window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,15));
  assert.equal(chart().querySelectorAll('li').length,1);assert.equal(chart().querySelector('li small').textContent,'100%');
  filter.value='chart-empty';filter.dispatchEvent(new window.Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,15));
  assert.equal(chart(),null);assert.match(document.querySelector('#view').textContent,/No focus time logged in this period/);
  assert.deepEqual(app.saved().sessions,seed.sessions);
  assert.deepEqual(app.errors.map(error=>error.message),[]);
});
