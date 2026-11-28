const test = require('node:test');
const assert = require('node:assert/strict');
const { initialState, dayInfo, commit, xpTotal, rankOf, start, pause, tick, complete, isFocusLocked, undoCompletion, deleteCompletion, MINUTE } = require('../src/domain/game');

const morning = +new Date(2026, 10, 6, 9);

function add(state, target = 25) {
  const quest = { id: String(state.quests.length), area: 'Mind', title: 'Train', target, focus: 0 };
  state.quests.push(quest);
  return quest;
}

test('focus accumulates across pauses and exact target earns base XP', () => {
  const state = initialState();
  const quest = add(state, 2);
  start(state, quest, 'focus', morning);
  pause(state, morning + MINUTE);
  state.timer.started = morning + 3 * MINUTE;
  complete(state, quest, morning + 4 * MINUTE);
  assert.equal(quest.focus, 2 * MINUTE);
  assert.equal(quest.penance, undefined);
  assert.equal(xpTotal(state), 20);
  assert.equal(state.sessions.length, 2);
  complete(state, quest, morning + 5 * MINUTE);
  assert.equal(xpTotal(state), 20);
});

test('focus target creates one penance and break time is separate', () => {
  const state = initialState();
  const quest = add(state, 1);
  start(state, quest, 'rest', morning);
  tick(state, morning + 5 * MINUTE);
  assert.equal(quest.focus, 0);
  start(state, quest, 'focus', morning + 5 * MINUTE);
  tick(state, morning + 6 * MINUTE + 1);
  const penance = quest.penance;
  assert.equal(penance.cleared, false);
  tick(state, morning + 31 * MINUTE);
  assert.equal(quest.penance, penance);
  assert.equal(quest.focus, 25 * MINUTE);
  assert.equal(state.timer, null);
});

test('daily cutoff settles once and can demote, then a fast quest can promote', () => {
  const state = initialState();
  state.settings.cutoff = '20:30';
  state.ledger.push({ amount: 105 });
  const quest = add(state);
  commit(state, quest, morning);
  const due = dayInfo(state, morning).due;
  assert.equal(rankOf(xpTotal(state)), 'Scout');
  tick(state, due);
  tick(state, due + MINUTE);
  assert.equal(xpTotal(state), 95);
  assert.equal(rankOf(xpTotal(state)), 'Initiate');
  commit(state, quest, due + MINUTE);
  start(state, quest, 'focus', due + MINUTE);
  complete(state, quest, due + 2 * MINUTE);
  assert.equal(xpTotal(state), 120);
  assert.equal(rankOf(xpTotal(state)), 'Scout');
  assert.equal(state.areas.find(area => area.id === 'Mind').xp, 25);
  tick(state, dayInfo(state, due + 2 * MINUTE).due);
  assert.equal(xpTotal(state), 130);
});

test('untracked completions earn base XP and late completion still incurs the missed day', () => {
  const state = initialState();
  state.ledger.push({ amount: 20 });
  const quest = add(state);
  commit(state, quest, morning);
  complete(state, quest, dayInfo(state, morning).due);
  assert.deepEqual(state.ledger.map(entry => entry.amount), [20, -10, 20]);
});


test('deleting a legacy completion reverses only its award and keeps focus history', () => {
  const state = initialState();
  const quest = add(state);
  const other = add(state);
  commit(state, quest, morning);
  start(state, quest, 'focus', morning);
  complete(state, quest, morning + MINUTE);
  delete state.ledger[0].questId;
  complete(state, other, morning + MINUTE);
  assert.equal(deleteCompletion(state, quest, morning + 2 * MINUTE), 25);
  assert.equal(deleteCompletion(state, quest, morning + 2 * MINUTE), null);
  assert.equal(xpTotal(state), 20);
  assert.equal(state.areas.find(area => area.id === quest.area).xp, 20);
  assert.equal(state.sessions.length, 1);
  assert.equal(state.days[dayInfo(state, morning).key].quests.length, 0);
});


test('reopening a completed quest reverses only its XP and can complete again once', () => {
  const state = initialState();
  const first = add(state);
  const second = add(state);
  complete(state, first, morning);
  complete(state, second, morning);
  assert.equal(xpTotal(state), 40);
  assert.equal(undoCompletion(state, first), 20);
  assert.equal(undoCompletion(state, first), null);
  assert.equal(first.completed, null);
  assert.equal(first.deletedAt, undefined);
  assert.equal(xpTotal(state), 20);
  complete(state, first, morning + MINUTE);
  assert.equal(xpTotal(state), 40);
  assert.equal(state.areas.find(area => area.id === first.area).xp, 40);
});


test('starting focus commits a backlog quest and holds the lock until the session ends', () => {
  const state = initialState();
  const quest = add(state);
  assert.equal(start(state, quest, 'focus', morning), true);
  assert.equal(quest.inProgress, true);
  assert.ok(state.days[dayInfo(state, morning).key].quests.includes(quest.id));
  assert.equal(isFocusLocked(state, quest), true);
  pause(state, morning + MINUTE);
  assert.equal(isFocusLocked(state, quest), true);
  complete(state, quest, morning + 2 * MINUTE);
  assert.equal(isFocusLocked(state, quest), false);
  assert.equal(state.timer, null);
});
