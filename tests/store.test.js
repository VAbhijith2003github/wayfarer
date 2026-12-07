const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createStore } = require('../src/desktop/storage/store');
const { initialState } = require('../src/domain/game');
const { workspaceKey } = require('../src/domain/workspace-sync');

test('legacy Areas load into the current save without changing XP or task history', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-area-migration-'));
  try {
    const old = initialState();
    old.areas = [{ id: 'Mind', name: 'Learning', xp: 25 }];
    old.quests.push({ id: 'old-task', title: 'Read', area: 'Mind', target: 25, focus: 0, completed: 123 });
    old.recurringQuests = [{ id: 'old-rule', title: 'Read', area: 'Mind', target: 25, cadence: 'daily', startDate: '2026-11-01' }];
    old.ledger.push({ at: 123, amount: 25, label: 'Read', questId: 'old-task' });
    const areaId = workspaceKey('area', 'Mind');
    old.cloudWorkspaceSync = { enabled: true, uid: 'test', acknowledged: { [areaId]: JSON.stringify({ id: areaId, kind: 'area', key: 'Mind', data: { value: old.areas[0] } }) }, pending: {} };
    fs.writeFileSync(path.join(directory, 'progress.json'), JSON.stringify({ version: 1, savedAt: 456, state: old }));
    const store = createStore(directory);
    const loaded = store.load().state;
    assert.equal(loaded.areas, undefined);
    assert.equal(loaded.quests[0].area, undefined);
    assert.equal(loaded.recurringQuests[0].area, undefined);
    assert.deepEqual(loaded.ledger, old.ledger);
    assert.equal(JSON.parse(loaded.cloudWorkspaceSync.acknowledged[areaId]).data, null);
    assert.equal(loaded.cloudWorkspaceSync.pending[areaId].data, null);
    assert.match(loaded.cloudWorkspaceSync.pending[areaId].operationId, /^[A-Za-z0-9_-]{1,180}$/);
    store.save(loaded);
    const saved = JSON.parse(fs.readFileSync(store.primary, 'utf8')).state;
    assert.equal(saved.areas, undefined);
    assert.equal(saved.quests[0].completed, 123);
    assert.deepEqual(saved.ledger, old.ledger);
    assert.equal(saved.cloudWorkspaceSync.pending[areaId].data, null);
    saved.cloudWorkspaceSync.pending[areaId].operationId = 'retire-123-0.75';
    fs.writeFileSync(store.primary, JSON.stringify({ version: 1, savedAt: 456, state: saved }));
    assert.match(store.load().state.cloudWorkspaceSync.pending[areaId].operationId, /^[A-Za-z0-9_-]{1,180}$/);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

function withStore(callback) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-reset-test-'));
  try {
    callback(createStore(directory), directory);
  } finally {
    for (const file of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, file));
    fs.rmdirSync(directory);
  }
}

test('reset replaces both primary and backup with empty state', () => {
  withStore((store, directory) => {
    const old = initialState();
    old.journal['2026-11-07'] = 'Sensitive sample journal text';
    old.quests.push({ id: 'old', description: 'Old sample description' });
    store.save(old);
    store.save(old);
    const fresh = initialState();
    store.reset(fresh);
    assert.deepEqual(store.load().state, fresh);
    for (const name of ['progress.json', 'progress.backup.json']) {
      const contents = fs.readFileSync(path.join(directory, name), 'utf8');
      assert.doesNotMatch(contents, /Sensitive sample|Old sample/);
      assert.deepEqual(JSON.parse(contents).state, fresh);
    }
    assert.equal(fs.existsSync(path.join(directory, 'reset.pending.json')), false);
  });
});

test('an interrupted reset resumes before an old save can load', () => {
  withStore((store, directory) => {
    const old = initialState();
    old.journal['2026-11-07'] = 'Old private entry';
    store.save(old);
    store.save(old);
    const rename = fs.renameSync;
    fs.renameSync = (source, destination) => {
      if (destination === path.join(directory, 'progress.backup.json')) throw new Error('Simulated locked backup');
      return rename(source, destination);
    };
    try {
      assert.throws(() => store.reset(initialState()), error => error.resetCommitted === true);
    } finally {
      fs.renameSync = rename;
    }
    assert.equal(fs.existsSync(path.join(directory, 'reset.pending.json')), true);
    assert.deepEqual(store.load().state, initialState());
    assert.doesNotMatch(fs.readFileSync(path.join(directory, 'progress.backup.json'), 'utf8'), /Old private entry/);
  });
});
