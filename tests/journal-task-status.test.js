const test = require('node:test');
const assert = require('node:assert/strict');
const { journalTaskDone } = require('../src/domain/journal-task-status');

test('journal task status respects the entry date and finished historical commitments', () => {
  const day = '2026-12-02', task = { id: 'planning', completed: +new Date('2026-12-01T11:00:00') };
  const state = { days: { [day]: { outcomes: [{ id: task.id, finished: true }] } } };
  assert.equal(journalTaskDone(state, task, day), true);
  task.completed = +new Date('2026-12-03T11:00:00');
  assert.equal(journalTaskDone(state, task, day), true);
  state.days[day].outcomes[0].finished = false;
  assert.equal(journalTaskDone(state, task, day), false);
  task.completed = +new Date('2026-12-02T11:00:00');
  assert.equal(journalTaskDone(state, task, day), true);
  task.completed = null;
  assert.equal(journalTaskDone(state, task, day), false);
  assert.equal(journalTaskDone({}, task, day), false);
});
