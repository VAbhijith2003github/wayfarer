const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { initialState, complete, undoCompletion } = require('../src/domain/game');
const { workspaceRecords, captureWorkspaceSync, acceptWorkspaceSync, workspaceKey } = require('../src/domain/workspace-sync');
const fresh = () => ({ ...initialState(), cloudWorkspaceSync: { enabled: true, uid: 'user', pending: {}, acknowledged: {} } });
function receive(source, target) {
  captureWorkspaceSync(source, crypto.randomUUID);
  const records = Object.values(source.cloudWorkspaceSync.pending);
  for (const r of records) {
    source.cloudWorkspaceSync.acknowledged[r.id] = JSON.stringify({ id: r.id, kind: r.kind, key: r.key, data: r.data });
    delete source.cloudWorkspaceSync.pending[r.id];
  }
  acceptWorkspaceSync(target, records);
  return records;
}
function seeded() {
  const s = fresh();
  s.projects.push({ id: 'project', name: 'Work' });
  s.quests.push({ id: 'task', title: 'Sample', target: 25, focus: 3000, completed: null, project: 'project' });
  s.sessions.push({ quest: 'task', mode: 'focus', start: 100, duration: 2000, project: 'project' });
  s.journal['2026-11-28'] = 'A note';
  s.recurringQuests = [{ id: 'daily', title: 'Daily', cadence: 'daily', startDate: '2026-11-28', target: 25 }];
  s.habitMonths = { '2026-11': [{ id: 'habit', name: 'Read', checked: { '2026-11-28': true }, xpStart: '2026-11-28' }] };
  return s;
}
test('all requested domains round-trip and task completion/undo carry XP atomically', () => {
  const a = seeded(), b = fresh();
  complete(a, a.quests[0], new Date('2026-11-28T12:00:00').getTime());
  receive(a, b);
  for (const field of ['projects', 'recurringQuests', 'journal', 'habitMonths', 'sessions']) assert.deepEqual(b[field], a[field]);
  assert.deepEqual(b.ledger.map(JSON.stringify).sort(), a.ledger.map(JSON.stringify).sort());
  assert.equal(b.quests[0].focus, 3000);
  assert.equal(b.quests[0].completed, a.quests[0].completed);
  undoCompletion(a, a.quests[0]); receive(a, b);
  assert.equal(b.quests[0].completed, null);
  assert.equal(b.ledger.filter(e => e.questId === 'task').length, 0);
});
test('independent focus intervals merge and repeated downloads do not duplicate focus or XP', () => {
  const a = seeded(), b = fresh(); receive(a, b);
  a.sessions.push({ quest: 'task', mode: 'focus', start: 200, duration: 500 }); a.quests[0].focus += 500;
  b.sessions.push({ quest: 'task', mode: 'focus', start: 300, duration: 700 }); b.quests[0].focus += 700;
  const ar = receive(a, fresh()), br = receive(b, fresh());
  acceptWorkspaceSync(a, br); acceptWorkspaceSync(b, ar);
  for (let i = 0; i < 3; i++) { acceptWorkspaceSync(a, ar); acceptWorkspaceSync(a, br); }
  assert.equal(a.quests[0].focus, 4200); assert.equal(b.quests[0].focus, 4200);
  assert.equal(a.sessions.length, 3);
});
test('deletions persist as tombstones and do not reappear after restart', () => {
  let a = seeded(); const b = fresh(); receive(a, b);
  a.projects = []; delete a.journal['2026-11-28']; a.habitMonths = {}; a.recurringQuests = [];
  captureWorkspaceSync(a, crypto.randomUUID); a = JSON.parse(JSON.stringify(a));
  const records = receive(a, b); assert.ok(records.every(r => r.data === null));
  assert.equal(b.projects.length, 0); assert.equal(Object.keys(b.journal).length, 0); assert.equal(b.recurringQuests.length, 0);
  captureWorkspaceSync(b, crypto.randomUUID); assert.equal(Object.keys(b.cloudWorkspaceSync.pending).length, 0);
});
test('edits during upload including reverting are kept pending; malformed pages apply nothing', () => {
  const a = seeded(), b = fresh(); receive(a, b);
  a.quests[0].title = 'Uploading'; captureWorkspaceSync(a, crypto.randomUUID);
  const original = a.cloudWorkspaceSync.pending[workspaceKey('task', 'task')];
  a.quests[0].title = 'Sample'; captureWorkspaceSync(a, crypto.randomUUID);
  assert.notEqual(a.cloudWorkspaceSync.pending[original.id].operationId, original.operationId);
  const before = JSON.stringify(b);
  assert.throws(() => acceptWorkspaceSync(b, [{ ...original, data: null }, { kind: 'bad' }]), /validation/);
  assert.equal(JSON.stringify(b), before);
});
test('an active focus task is preserved while unrelated changes download', () => {
  const a = seeded(), b = fresh(); receive(a, b);
  b.timer = { quest: 'task' }; a.quests[0].title = 'Remote'; a.projects[0].name = 'Changed';
  receive(a, b); assert.equal(b.quests[0].title, 'Sample'); assert.equal(b.projects[0].name, 'Changed');
});

test('a shared focus project survives a stale cloud copy and preserves its corrected duration', () => {
  const state = fresh();
  state.projects.push({ id: 'project', name: 'Work' });
  state.quests.push({ id: 'task', title: 'Focus', target: 25, focus: 2000, completed: null, project: null });
  state.sessions.push({ quest: 'task', mode: 'focus', start: 100, duration: 2000, project: null, sharedSessionId: 'timer', segment: 0 });
  const id = workspaceKey('session', 'shared:timer:0');
  const remote = workspaceRecords(state).get(id);
  state.cloudWorkspaceSync.acknowledged[id] = JSON.stringify(remote);
  state.quests[0].project = 'project'; state.sessions[0].project = 'project';
  captureWorkspaceSync(state, crypto.randomUUID);
  assert.equal(state.cloudWorkspaceSync.pending[id].data.value.project, 'project');
  const correctedDuration = structuredClone(remote); correctedDuration.data.value.duration = 2100;
  acceptWorkspaceSync(state, [correctedDuration], crypto.randomUUID);
  assert.equal(state.sessions[0].project, 'project');
  assert.equal(state.sessions[0].duration, 2100);
  assert.equal(state.cloudWorkspaceSync.pending[id].data.value.project, 'project');
  assert.equal(state.cloudWorkspaceSync.pending[id].data.value.duration, 2100);
});

test('a stale blank cloud project queues a correction even when local focus already matches', () => {
  const state = fresh();
  state.projects.push({ id: 'project', name: 'Work' });
  state.quests.push({ id: 'task', title: 'Focus', target: 25, focus: 2000, completed: null, project: 'project' });
  state.sessions.push({ quest: 'task', mode: 'focus', start: 100, duration: 2000, project: 'project', sharedSessionId: 'timer', segment: 0 });
  const id = workspaceKey('session', 'shared:timer:0');
  const remote = structuredClone(workspaceRecords(state).get(id));
  remote.data.value.project = null;
  assert.ok(acceptWorkspaceSync(state, [remote], crypto.randomUUID) > 0);
  assert.equal(state.sessions[0].project, 'project');
  assert.equal(state.cloudWorkspaceSync.pending[id].data.value.project, 'project');
});

test('a newly assigned cloud task backfills only missing focus projects', () => {
  const state = fresh();
  state.projects.push({ id: 'project', name: 'Work' });
  state.quests.push({ id: 'task', title: 'Focus', target: 25, focus: 2000, completed: null, project: null });
  state.sessions.push({ quest: 'task', mode: 'focus', start: 100, duration: 2000, project: null, sharedSessionId: 'timer', segment: 0 });
  const remoteTask = workspaceRecords(state).get(workspaceKey('task', 'task'));
  remoteTask.data.value.project = 'project';
  acceptWorkspaceSync(state, [remoteTask], crypto.randomUUID);
  assert.equal(state.sessions[0].project, 'project');
  assert.equal(state.cloudWorkspaceSync.pending[workspaceKey('session', 'shared:timer:0')].data.value.project, 'project');
});

test('legacy cloud Areas are retired while task XP and recurrence survive', () => {
  const state = fresh();
  const area = { id: workspaceKey('area', 'Mind'), kind: 'area', key: 'Mind', data: { value: { id: 'Mind', name: 'Learning', xp: 25 } } };
  const task = { id: workspaceKey('task', 'old'), kind: 'task', key: 'old', data: { value: { id: 'old', title: 'Read', area: 'Mind', target: 25, completed: 123 }, focusBase: 0, rewards: [{ at: 123, amount: 25, label: 'Read', questId: 'old' }] } };
  acceptWorkspaceSync(state, [area, task]);
  assert.equal(state.areas, undefined);
  assert.equal(state.quests[0].area, undefined);
  assert.equal(state.ledger[0].amount, 25);
  captureWorkspaceSync(state, crypto.randomUUID);
  assert.equal(state.cloudWorkspaceSync.pending[area.id].data, null);
  assert.match(state.cloudWorkspaceSync.pending[area.id].operationId, /^[A-Za-z0-9_-]{1,180}$/);
  assert.equal(state.cloudWorkspaceSync.pending[task.id], undefined);
  assert.equal(JSON.parse(state.cloudWorkspaceSync.acknowledged[task.id]).data.value.area, undefined);
});
