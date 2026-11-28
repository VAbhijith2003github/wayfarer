const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { initialState } = require('../src/domain/game');
const { createCloudAccount } = require('../src/desktop/cloud/cloud-account');
const { captureTaskSync, acceptTaskSync } = require('../src/domain/task-sync');

function workspace() {
  return { ...initialState(), cloudTaskSync: { uid: 'user', enabled: true, acknowledged: {}, pending: {} } };
}
const task = () => ({ id: 'sample-task', title: 'Sample', description: '', target: 25, focus: 0, completed: null });

function database() {
  const documents = new Map();
  let offline = false;
  let loseCommitReply = false;
  let commits = 0;
  const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => structuredClone(body) });
  return {
    documents,
    get commits() { return commits; },
    set offline(value) { offline = value; },
    set loseCommitReply(value) { loseCommitReply = value; },
    async request(url, options = {}) {
      if (offline) throw Error('Network unavailable');
      if (url.includes('signInWithPassword')) return json(200, { localId: 'user', email: 'fixture@example.com', idToken: 'fixture-token', expiresIn: '3600' });
      assert.equal(options.headers.Authorization, 'Bearer fixture-token');
      if (url.endsWith('documents:commit')) {
        const { writes } = JSON.parse(options.body);
        if (writes.some(write => write.currentDocument?.exists === false && documents.has(write.update.name))) return json(409, {});
        for (const write of writes) documents.set(write.update.name, write.update);
        commits++;
        if (loseCommitReply) { loseCommitReply = false; throw Error('Connection lost after commit'); }
        return json(200, { commitTime: new Date().toISOString() });
      }
      const parsed = new URL(url);
      const key = decodeURIComponent(parsed.pathname.slice('/v1/'.length));
      if (parsed.searchParams.has('pageSize')) {
        const rows = [...documents.values()].filter(document => document.name.startsWith(key + '/'));
        const offset = Number(parsed.searchParams.get('pageToken') || 0);
        const page = rows.slice(offset, offset + 1);
        return json(200, { documents: page, nextPageToken: offset + 1 < rows.length ? String(offset + 1) : '' });
      }
      return documents.has(key) ? json(200, documents.get(key)) : json(404, {});
    }
  };
}

async function client(db) {
  const account = createCloudAccount({ apiKey: 'fixture-key', projectId: 'fixture' }, 'user', db.request.bind(db));
  await account.signIn('fixture@example.com', 'fixture-password');
  return account;
}

async function sync(workspace, account) {
  captureTaskSync(workspace, crypto.randomUUID);
  const pending = Object.values(workspace.cloudTaskSync.pending);
  for (const record of pending) {
    await account.uploadTasks([record]);
    workspace.cloudTaskSync.acknowledged[record.id] = JSON.stringify(record.payload);
    delete workspace.cloudTaskSync.pending[record.id];
  }
  let token = '';
  do {
    const page = await account.downloadTasks(token);
    acceptTaskSync(workspace, page.records);
    token = page.nextPageToken;
  } while (token);
}

test('two profiles upload and download tasks with server write order deciding conflicts', async () => {
  const db = database(), account = await client(db), first = workspace(), second = workspace();
  first.quests.push(task());
  await sync(first, account);
  await sync(second, account);
  assert.equal(second.quests[0].title, 'Sample');
  first.quests[0].title = 'First device edit';
  second.quests[0].title = 'Second device edit';
  await sync(first, account);
  await sync(second, account);
  await sync(first, account);
  assert.equal(first.quests[0].title, 'Second device edit');
  assert.equal(db.commits, 3);
});

test('offline queue survives serialization and syncs after reconnection', async () => {
  const db = database(), account = await client(db), original = workspace();
  original.quests.push(task());
  db.offline = true;
  captureTaskSync(original, crypto.randomUUID);
  await assert.rejects(sync(original, account), /offline/);
  const restored = JSON.parse(JSON.stringify(original));
  assert.equal(Object.keys(restored.cloudTaskSync.pending).length, 1);
  db.offline = false;
  await sync(restored, account);
  assert.equal(Object.keys(restored.cloudTaskSync.pending).length, 0);
  const second = workspace();
  await sync(second, account);
  assert.equal(second.quests[0].title, 'Sample');
});

test('retry after a lost upload response cannot overwrite a newer remote edit', async () => {
  const db = database(), account = await client(db), first = workspace(), second = workspace();
  first.quests.push(task());
  db.loseCommitReply = true;
  await assert.rejects(sync(first, account), /offline/);
  await sync(second, account);
  second.quests[0].title = 'Newer remote edit';
  await sync(second, account);
  await sync(first, account);
  assert.equal(first.quests[0].title, 'Newer remote edit');
  assert.equal(db.commits, 2);
});

test('editing during upload keeps the later change queued, including reverting to the prior value', () => {
  const data = workspace(); data.quests.push(task());
  captureTaskSync(data, crypto.randomUUID);
  const original = data.cloudTaskSync.pending['sample-task'];
  data.cloudTaskSync.acknowledged['sample-task'] = JSON.stringify(original.payload);
  data.quests[0].title = 'Uploading edit';
  captureTaskSync(data, crypto.randomUUID);
  const edited = data.cloudTaskSync.pending['sample-task'].operationId;
  data.quests[0].title = 'Sample';
  captureTaskSync(data, crypto.randomUUID);
  assert.notEqual(data.cloudTaskSync.pending['sample-task'].operationId, edited);
  assert.equal(data.cloudTaskSync.pending['sample-task'].payload.title, 'Sample');
});

test('deletion propagates and incoming changes preserve local focus, completion and XP', async () => {
  const db = database(), account = await client(db), first = workspace(), second = workspace();
  first.quests.push(task());
  await sync(first, account); await sync(second, account);
  second.quests[0].focus = 60000; second.quests[0].completed = 123456;
  const beforeLedger = JSON.stringify(second.ledger);
  first.quests[0].deletedAt = Date.now();
  await sync(first, account); await sync(second, account);
  assert.ok(second.quests[0].deletedAt);
  assert.equal(second.quests[0].focus, 60000);
  assert.equal(second.quests[0].completed, 123456);
  assert.equal(JSON.stringify(second.ledger), beforeLedger);
});

test('paging, invalid cloud data and active focus task protection', async () => {
  const db = database(), account = await client(db), first = workspace(), second = workspace();
  first.quests.push(task(), { ...task(), id: 'second-task', title: 'Second task' });
  await sync(first, account); await sync(second, account);
  assert.equal(second.quests.length, 2);
  second.timer = { quest: 'sample-task' };
  acceptTaskSync(second, [{ id: 'sample-task', payload: { title: 'New title', description: '', target: 45 } }]);
  assert.equal(second.quests[0].title, 'Sample');
  assert.throws(() => acceptTaskSync(second, [{ id: '../users/another', payload: task() }]), /invalid/);
});
