const { workspaceRecords, captureWorkspaceSync, acceptWorkspaceSync, validWorkspaceRecord } = require('../../domain/workspace-sync');
const TEST_UID = '87xIyB3vhoSuZQ8dr6RzsCSJ8rP2';
function enableSync(state, uid, makeId) {
  if (state.demoProfile) throw Error('The demo profile stays local and cannot be synced. Switch to your test workspace first.');
  if (uid !== TEST_UID) throw Error('This mobile preview uses the college test account only.');
  if (state.cloudWorkspaceSync?.uid && state.cloudWorkspaceSync.uid !== uid) throw Error('This workspace belongs to a different account.');
  if (!state.cloudWorkspaceSync) {
    const defaults = [...workspaceRecords(state)].filter(([, r]) => r.kind === 'area');
    state.cloudWorkspaceSync = { uid, enabled: true, acknowledged: Object.fromEntries(defaults.map(([id, r]) => [id, JSON.stringify(r)])), pending: {} };
  }
  state.cloudWorkspaceSync.enabled = true;
  captureWorkspaceSync(state, makeId);
}
function decodeRecord(document) {
  const value = JSON.parse(document.payload);
  if (!validWorkspaceRecord(value)) throw Error('A cloud record could not be read safely.');
  return value;
}
function acknowledge(state, records) {
  for (const record of records) {
    if (state.cloudWorkspaceSync.pending[record.id]?.operationId !== record.operationId) continue;
    const { operationId, ...clean } = record;
    state.cloudWorkspaceSync.acknowledged[record.id] = JSON.stringify(clean);
    delete state.cloudWorkspaceSync.pending[record.id];
  }
}
module.exports = { TEST_UID, enableSync, decodeRecord, acknowledge, captureWorkspaceSync, acceptWorkspaceSync };
