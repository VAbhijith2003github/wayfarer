const test = require('node:test');
const assert = require('node:assert/strict');
const { liveTimerTransition, applyLiveTimer } = require('../src/domain/live-timer');
const { initialState, tick, pause } = require('../src/domain/game');
const { workspaceRecords } = require('../src/domain/workspace-sync');
const blank = { timer: null, lastSegment: null, ended: null };
const start = () => liveTimerTransition(blank, 'start', { mode: 'focus', quest: 'task', project: 'original', duration: 60000 }, 10000, () => 'shared-session');
function workspace() {
  const s = initialState(); s.cloudWorkspaceSync = { enabled: true, pending: {}, acknowledged: {} };
  s.quests.push({ id: 'task', title: 'Focus', target: 1, focus: 0, completed: null }); return s;
}
test('shared pause/resume/end use the same segments and preserve the project', () => {
  const running = start();
  const paused = liveTimerTransition(running, 'pause', {}, 20000);
  assert.equal(paused.timer.remaining, 50000); assert.equal(paused.timer.started, null);
  assert.equal(paused.lastSegment.duration, 10000); assert.equal(paused.lastSegment.project, 'original');
  const resumed = liveTimerTransition(paused, 'resume', {}, 30000);
  assert.equal(resumed.timer.segment, 1);
  const ended = liveTimerTransition(resumed, 'end', {}, 45000);
  assert.equal(ended.timer, null); assert.equal(ended.lastSegment.duration, 15000);
  const s = workspace();
  for (const snapshot of [running, paused, paused, resumed, ended, ended]) applyLiveTimer(s, { ...snapshot, version: 'v' });
  assert.equal(s.sessions.length, 2); assert.equal(s.quests[0].focus, 25000);
  const records = [...workspaceRecords(s).values()].filter(r => r.kind === 'session');
  assert.equal(records.length, 2); assert.notEqual(records[0].key, records[1].key);
});
test('both devices expiring produce the same single interval, capped at the deadline', () => {
  const running = start();
  assert.equal(liveTimerTransition(running, 'expire', {}, 69999), running);
  const a = liveTimerTransition(running, 'expire', {}, 70000);
  const b = liveTimerTransition(running, 'expire', {}, 80000);
  assert.deepEqual(a, b); assert.equal(a.lastSegment.duration, 60000); assert.equal(a.ended.at, 70000);
  const s = workspace(); applyLiveTimer(s, { ...a, version: 'v' }); applyLiveTimer(s, { ...b, version: 'v' });
  assert.equal(s.sessions.length, 1); assert.equal(s.quests[0].focus, 60000);
});
test('assigning a project during shared focus carries it into later intervals', () => {
  const running = liveTimerTransition(blank, 'start', { mode: 'focus', quest: 'task', project: null, duration: 60000 }, 10000, () => 'shared-session');
  const paused = liveTimerTransition(running, 'pause', { project: 'project' }, 20000);
  assert.equal(paused.timer.project, 'project');
  assert.equal(paused.lastSegment.project, 'project');
  const resumed = liveTimerTransition(paused, 'resume', {}, 30000);
  const ended = liveTimerTransition(resumed, 'end', {}, 40000);
  assert.equal(ended.lastSegment.project, 'project');
});
test('mirrored timers never independently finalize history during local ticks or pause', () => {
  const s = workspace(); s.timer = start().timer;
  tick(s, 100000); pause(s, 100000);
  assert.ok(s.timer); assert.equal(s.sessions.length, 0);
});
test('paused shared timers do not expire and invalid data is rejected', () => {
  const paused = liveTimerTransition(start(), 'pause', {}, 20000);
  assert.equal(liveTimerTransition(paused, 'expire', {}, 999999), paused);
  assert.throws(() => liveTimerTransition(blank, 'start', { mode: 'focus', duration: 1000 }, 10000, () => 'id'), /Invalid/);
});
