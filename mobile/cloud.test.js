const test = require('node:test'), assert = require('node:assert/strict');
const { readWorkspace, saveTask, writeWorkspace } = require('./workspace');
const { TEST_UID, enableSync, acknowledge, captureWorkspaceSync, acceptWorkspaceSync, decodeRecord } = require('./src/cloud/protocol');
const { workspaceRecords } = require('./domain/workspace-sync');
let counter = 0; const id = () => 'operation-' + ++counter;
const now = +new Date(2026, 11, 1, 12);
test('mobile preview rejects personal accounts and never queues untouched defaults', () => {
  const state = readWorkspace(null);
  assert.throws(() => enableSync(state, 'personal-account', id), /test account/);
  assert.equal(state.cloudWorkspaceSync, undefined);
  enableSync(state, TEST_UID, id);
  assert.deepEqual(state.cloudWorkspaceSync.pending, {});
});
test('offline changes survive restart, keep newer edits, and merge desktop records', () => {
  const state = readWorkspace(null); enableSync(state, TEST_UID, id);
  const task = saveTask(state, { title: 'Offline task @3pm', description: '', target: '25', plannedDate: '', project: null }, now);
  captureWorkspaceSync(state, id);
  const first = Object.values(state.cloudWorkspaceSync.pending).find(r => r.kind === 'task');
  const restored = readWorkspace(writeWorkspace(state));
  restored.quests[0].title = 'A newer local edit'; captureWorkspaceSync(restored, id);
  acknowledge(restored, [first]);
  assert.ok(restored.cloudWorkspaceSync.pending[first.id]);
  const latest = Object.values(restored.cloudWorkspaceSync.pending); acknowledge(restored, latest);
  assert.equal(Object.keys(restored.cloudWorkspaceSync.pending).length, 0);
  const remote = readWorkspace(null); remote.projects.push({ id: 'desktop-project', name: 'Desktop project' });
  acceptWorkspaceSync(restored, [...workspaceRecords(remote).values()].filter(r => r.kind === 'project'));
  assert.equal(restored.projects[0].name, 'Desktop project');
  assert.equal(restored.quests[0].title, 'A newer local edit');
  assert.equal(task.reminderTime, '15:00');
});
test('pending edits resist incoming values and invalid cloud data cannot be applied', () => {
  const state = readWorkspace(null); enableSync(state, TEST_UID, id);
  saveTask(state, { title: 'Local', description: '', target: '25', plannedDate: '', project: null }, now);
  captureWorkspaceSync(state, id);
  const local = Object.values(state.cloudWorkspaceSync.pending).find(r => r.kind === 'task');
  const changed = structuredClone(local); changed.data.value.title = 'Remote';
  acceptWorkspaceSync(state, [changed]); assert.equal(state.quests[0].title, 'Local');
  assert.throws(() => decodeRecord({ payload: '{"id":"invalid"}' }), /safely/);
});
