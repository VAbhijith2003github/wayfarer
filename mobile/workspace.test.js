const assert = require('node:assert/strict');
const test = require('node:test');
const { game, maintain, readWorkspace, remainingMs, saveTask, timerAction, writeWorkspace } = require('./workspace');

const noon = +new Date(2026, 11, 1, 12);
const today = game.dateKey(noon);
const taskDraft = { title: 'Revise notes', description: '', target: '25', plannedDate: today, project: null };

test('task edits and completion use the desktop record and XP rules', () => {
  const state = readWorkspace(null);
  const task = saveTask(state, { ...taskDraft, commit: true }, noon);
  assert.deepEqual(state.days[today].quests, [task.id]);
  saveTask(state, { ...taskDraft, id: task.id, title: 'Revise chapter one' }, noon);
  assert.equal(state.quests.length, 1);
  game.complete(state, task, noon);
  assert.equal(game.xpTotal(state), game.BASE_XP);
  assert.equal(readWorkspace(writeWorkspace(state)).quests[0].title, 'Revise chapter one');
  game.undoCompletion(state, task);
  assert.equal(game.xpTotal(state), 0);
  assert.throws(() => saveTask(state, { ...taskDraft, plannedDate: '2026-02-31' }, noon), /real date/);
});

test('a persisted timer expires after reopening and logs each interval once', () => {
  const state = readWorkspace(null);
  state.settings.focus = 1;
  const task = saveTask(state, taskDraft, noon);
  assert.equal(timerAction(state, 'focus', noon, task.id), true);
  timerAction(state, 'pause', noon + 10_000);
  assert.equal(remainingMs(state.timer, noon + 30_000), 50_000);
  timerAction(state, 'resume', noon + 30_000);
  const restored = readWorkspace(writeWorkspace(state));
  maintain(restored, noon + 120_000);
  maintain(restored, noon + 180_000);
  assert.equal(restored.timer, null);
  assert.deepEqual(restored.sessions.map(session => session.duration), [10_000, 50_000]);
  assert.equal(restored.quests[0].focus, 60_000);
});

test('daily schedules generate the desktop occurrences without duplicating commitments', () => {
  const state = readWorkspace(null);
  const first = saveTask(state, { ...taskDraft, cadence: 'daily' }, noon);
  assert.equal(first.plannedDate, today);
  maintain(state, noon);
  assert.deepEqual(state.days[today].quests, [first.id]);
  assert.equal(new Set(state.quests.map(task => task.id)).size, state.quests.length);
});

test('checking and unchecking a habit adds and removes its XP', () => {
  const state = readWorkspace(null);
  const month = today.slice(0, 7);
  state.habitMonths[month] = [{ id: 'reading', name: 'Read', checked: {}, xpStart: today }];
  game.setHabitCheck(state, month, 'reading', today, true, noon);
  assert.equal(game.xpTotal(state), game.HABIT_REWARD_XP);
  game.setHabitCheck(state, month, 'reading', today, false, noon);
  assert.equal(game.xpTotal(state), 0);
});

test('editing a timed desktop task preserves its explicit schedule', () => {
  const state = readWorkspace(null);
  const task = saveTask(state, taskDraft, noon);
  task.reminderTime = '20:00';
  saveTask(state, { ...taskDraft, id: task.id, title: 'Updated notes title' }, noon);
  assert.equal(task.reminderTime, '20:00');
  saveTask(state, { ...taskDraft, id: task.id, title: 'Updated @3pm' }, noon);
  assert.equal(task.reminderTime, '15:00');
});
