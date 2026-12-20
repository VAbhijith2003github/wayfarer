const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { initialState } = require('../src/domain/game');
const { makeSleepPause, applySleepPause, resumeSleepingSharedTimerLocally } = require('../src/domain/sleep-pause');
const { createPowerPause } = require('../src/desktop/power/power-pause');
function workspace(shared = false) {
  const state = initialState();
  state.quests.push({ id: 'task', title: 'Focus', target: 25, focus: 0, completed: null });
  state.timer = { quest: 'task', mode: 'focus', created: 10000, started: 10000, duration: 60000, remaining: 60000, project: 'project' };
  if (shared) { Object.assign(state.timer, { id: 'shared-sleep', shared: true, sharedVersion: 'v1', segment: 0 }); state.cloudWorkspaceSync = { enabled: true, pending: {}, acknowledged: {} }; }
  return state;
}
test('local sleep pauses at suspension, logs only awake time, and repeated wake handling is idempotent', () => {
  const s = workspace(), event = makeSleepPause(s, 20000, () => 'event');
  applySleepPause(s, event); applySleepPause(s, event);
  assert.equal(s.timer.started, null); assert.equal(s.timer.remaining, 50000);
  assert.equal(s.sessions.length, 1); assert.equal(s.quests[0].focus, 10000);
  assert.equal(s.sessions[0].project, 'project');
});
test('wake-time stale expiry is corrected without losing other edits or adding sleep time', () => {
  const s = workspace(), event = makeSleepPause(s, 20000, () => 'event');
  s.timer = null; s.sessions.push({ quest: 'task', mode: 'focus', start: 10000, duration: 60000 }); s.quests[0].focus = 60000;
  s.quests[0].title = 'Unsaved edit'; applySleepPause(s, event);
  assert.equal(s.quests[0].focus, 10000); assert.equal(s.quests[0].title, 'Unsaved edit'); assert.equal(s.timer.remaining, 50000);
});
test('shared sleep persists the original timestamp and version for retry after reconnection', () => {
  const s = workspace(true), event = makeSleepPause(s, 20000, () => 'operation'); applySleepPause(s, event);
  assert.equal(s.cloudWorkspaceSync.liveCommand.action, 'sleep'); assert.equal(s.cloudWorkspaceSync.liveCommand.sleepAt, 20000);
  assert.equal(s.cloudWorkspaceSync.liveCommand.version, 'v1'); assert.equal(s.quests[0].focus, 10000);
  assert.equal(s.sessions[0].sharedSessionId, 'shared-sleep');
  require('../src/domain/workspace-sync').captureWorkspaceSync(s, () => 'operation');
  assert.equal(Object.values(s.cloudWorkspaceSync.pending).some(r => r.kind === 'session'), false,
    'Provisional shared intervals must not overwrite the authoritative server history');
});
test('breaks pause without task focus, and already-paused or absent timers remain untouched', () => {
  const s = workspace(); s.timer.mode = 'rest'; s.timer.quest = null;
  applySleepPause(s, makeSleepPause(s, 20000, () => 'event')); assert.equal(s.quests[0].focus, 0); assert.equal(s.sessions[0].mode, 'rest');
  assert.equal(makeSleepPause(s, 30000, () => 'event'), null); s.timer = null; assert.equal(makeSleepPause(s, 30000, () => 'event'), null);
});
test('an old sleep event never replaces a different new session', () => {
  const s = workspace(), event = makeSleepPause(s, 20000, () => 'event'); s.timer.created = 30000;
  assert.equal(applySleepPause(s, event), false); assert.equal(s.timer.created, 30000);
});
test('a legacy shared sleep pause can continue locally without adding sleep time', () => {
  const s = workspace(true);
  applySleepPause(s, makeSleepPause(s, 20000, () => 'operation'));
  assert.equal(resumeSleepingSharedTimerLocally(s, 30000), true);
  assert.equal(s.timer.started, 30000);
  assert.equal(s.timer.remaining, 50000);
  assert.equal(s.timer.shared, undefined);
  assert.equal(s.cloudWorkspaceSync.liveCommand.action, 'sleep');
  assert.deepEqual(s.cloudWorkspaceSync.liveCleanup, { timerId: 'shared-sleep' });
  require('../src/domain/game').pause(s, 40000);
  assert.equal(s.quests[0].focus, 20000);
  assert.equal(s.sessions.length, 2);
});

test('sleep no longer creates a pause, while old durable markers can still be acknowledged', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-sleep-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  let saved = workspace(); const sent = [], monitor = new EventEmitter();
  const store = { load: () => ({ state: structuredClone(saved) }), save: state => { saved = structuredClone(state); } };
  const power = createPowerPause({ directory, store, powerMonitor: monitor, now: () => 20000, send: event => sent.push(event) });
  monitor.emit('suspend'); monitor.emit('resume');
  assert.equal(saved.timer.started, 10000); assert.equal(saved.quests[0].focus, 0); assert.equal(sent.length, 0);
  assert.equal(power.pending(), null);
  const oldEvent = makeSleepPause(saved, 20000, () => 'legacy');
  fs.writeFileSync(path.join(directory, 'sleep-pause.json'), JSON.stringify(oldEvent));
  const recovered = createPowerPause({ directory });
  assert.equal(recovered.pending().at, 20000);
  const stale = workspace(); recovered.protect(stale); assert.equal(stale.timer.started, null);
  recovered.acknowledge('wrong-id'); assert.ok(recovered.pending()); recovered.acknowledge(recovered.pending().id); assert.equal(recovered.pending(), null);
});

test('a running local timer includes elapsed sleep time and settles on wake', () => {
  const state = workspace();
  require('../src/domain/game').tick(state, 80000);
  assert.equal(state.timer, null);
  assert.equal(state.sessions.length, 1);
  assert.equal(state.sessions[0].duration, 60000);
  assert.equal(state.quests[0].focus, 60000);
});
