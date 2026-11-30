'use strict';

// Reads application code only. Never reads the installed app's user profile.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const currentGame = require('../src/domain/game');
const { createStore } = require('../src/desktop/storage/store');

const legacyApp = process.argv[2] && path.resolve(process.argv[2]);
if (!legacyApp || !['game.js', 'store.js'].every(name => fs.existsSync(path.join(legacyApp, name)))) {
  throw Error('Pass the installed resources/app directory containing game.js and store.js. No user save is needed.');
}
const reportDirectory = path.resolve(process.argv[3] || path.join(__dirname, '../.validation'));
const runDirectory = path.join(reportDirectory, 'save-compat-' + randomUUID());
fs.mkdirSync(runDirectory, { recursive: true });
const legacyGame = require(path.join(legacyApp, 'game.js'));
const legacyStore = require(path.join(legacyApp, 'store.js')).createStore;
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const now = +new Date('2026-11-30T12:00:00+05:30');
const date = currentGame.dateKey(now), month = date.slice(0, 7);
const state = legacyGame.initialState();
state.projects = [{ id: 'compat-project', name: 'Synthetic project' }];
state.quests = [
  { id: 'compat-open', title: 'Existing task', description: 'Keep this description', project: 'compat-project', area: 'Mind', target: 25, focus: 60000, plannedDate: date, reminderTime: '16:30', scheduleDuration: 45, completed: null },
  { id: 'compat-done', title: 'Completed task', project: null, area: 'Body', target: 10, focus: 0, plannedDate: date, completed: now - 300000 },
  { id: 'compat-deleted', title: 'Deleted task', project: null, target: 10, focus: 0, completed: null, deletedAt: now - 600000 },
];
state.sessions = [
  { quest: 'compat-open', project: 'compat-project', mode: 'focus', start: now - 600000, duration: 60000 },
  { quest: 'compat-open', mode: 'focus', start: now - 900000, duration: 30000 },
];
state.ledger = [{ at: now - 300000, amount: 10, label: 'Synthetic completion', questId: 'compat-done' }];
state.days[date] = { quests: ['compat-open', 'compat-done'], due: now + 12 * 3600000, settled: false };
state.journal[date] = 'Original journal';
state.journalTitles = { [date]: 'Original title' };
state.journalBlocks = { [date]: [{ id: 'compat-block', type: 'text', text: 'Original journal', html: '<strong>Original</strong> journal' }] };
state.habitMonths[month] = [{ id: 'compat-habit', name: 'Read', checked: { [date]: true }, xpStart: date }];
state.recurringQuests = [{ id: 'compat-recurring', title: 'Recurring task', target: 25, area: 'Mind', project: 'compat-project', cadence: 'daily', startDate: date }];
state.plannerBlocks = [{ id: 'compat-block-time', taskId: 'compat-open', date, start: 600, end: 630, title: 'Extra block' }];
state.notifications = [{ title: 'Saved reminder', body: 'Synthetic notification', at: now, read: false }];
state.clock = { timer: { duration: 300000, remaining: 300000, endsAt: null }, stopwatch: { elapsed: 12345, startedAt: null },
  alarms: [{ id: 'compat-alarm', label: 'Saved alarm', at: now + 3600000, time: '13:00', sound: 'morning', weekdays: [1], enabled: true }] };
legacyGame.enableProductivity(state);

const checks = [];
const passed = name => { checks.push({ name, passed: true }); console.log('PASS: ' + name); };
const primaryDirectory = path.join(runDirectory, 'Progress');
const old = legacyStore(primaryDirectory, { now: () => now });
old.save(state); old.snapshot();
const originalBackup = path.join(runDirectory, 'before-upgrade-2026-11-30.json');
fs.copyFileSync(old.primary, originalBackup);
const originalHash = hash(originalBackup);
const upgraded = createStore(primaryDirectory, { now: () => now + 1000 });
const loaded = upgraded.load().state;
assert.deepEqual(loaded, state);
assert.equal(hash(originalBackup), originalHash);
passed('Current store opens an installed-version save with every synthetic record intact');
currentGame.enableProductivity(loaded);
assert.deepEqual(loaded, state);
passed('Productivity initialization is lossless for installed-version local data');
loaded.quests[0].title = 'Edited in new build';
loaded.journalTitles[date] = 'Edited in new build';
loaded.habitMonths[month][0].checked[date] = false;
upgraded.save(loaded);
assert.deepEqual(createStore(primaryDirectory).load().state, loaded);
assert.equal(JSON.parse(fs.readFileSync(upgraded.primary)).version, 1);
passed('New edits save and reopen using the existing version-1 format');
const exportFile = path.join(runDirectory, 'new-build-export.json');
upgraded.exportFile(exportFile);
const oldReader = legacyStore(primaryDirectory, { now: () => now + 2000 });
assert.deepEqual(oldReader.load().state, loaded);
assert.deepEqual(oldReader.previewFile(exportFile).state, loaded);
legacyGame.enableProductivity(oldReader.load().state);
passed('Installed-version store reads both the new local save and its exported backup');
const restorePreview = oldReader.previewFile(originalBackup);
oldReader.restore(restorePreview.state);
assert.deepEqual(oldReader.load().state, state);
assert.deepEqual(createStore(primaryDirectory).load().state, state);
const beforeRestore = oldReader.listSnapshots().find(snapshot => snapshot.reason === 'before-restore');
assert.ok(beforeRestore);
assert.deepEqual(oldReader.previewSnapshot(beforeRestore.id).state, loaded);
assert.equal(hash(originalBackup), originalHash);
passed('Rollback restores the dated pre-upgrade backup and keeps a before-restore recovery point');

const report = { testedAt: new Date().toISOString(), legacyVersion: require(path.join(legacyApp, 'package.json')).version,
  currentVersion: require('../package.json').version, passed: true, checks, syntheticDataOnly: true,
  installedProfileRead: false, installedFilesChanged: false, realInstallerTested: false, liveDesktopTested: false,
  rollbackScope: 'Local-only workspace; restore pre-upgrade backup before downgrading. Shared live timers are excluded.' };
fs.writeFileSync(path.join(runDirectory, 'result.json'), JSON.stringify(report, null, 2));
console.log('Report: ' + path.join(runDirectory, 'result.json'));
