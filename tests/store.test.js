const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createStore } = require('../src/desktop/storage/store');
const { initialState } = require('../src/domain/game');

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
