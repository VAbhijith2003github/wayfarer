const test = require('node:test');
const assert = require('node:assert/strict');
const { mentionedTaskTime, taskReminderTime, dueTaskReminders } = require('../src/domain/task-reminders');

test('task mentions support local 12-hour and 24-hour times', () => {
  assert.equal(mentionedTaskTime('Call @3:30pm', ''), '15:30');
  assert.equal(mentionedTaskTime('Call', '@ 07:05'), '07:05');
  assert.equal(mentionedTaskTime('@12am', ''), '00:00');
  assert.equal(mentionedTaskTime('Mail person@15:30.example', '@25:30'), '');
});

test('reminders respect the lead time, completion, rescheduling and duplicate protection', () => {
  const task = { plannedDate: '2026-11-13', reminderTime: '00:05' };
  const due = taskReminderTime(task);
  assert.deepEqual(dueTaskReminders([task], due - 600001, 10), []);
  assert.deepEqual(dueTaskReminders([task], due - 600000, 10), [task]);
  assert.deepEqual(dueTaskReminders([task], due, 10), []);
  assert.deepEqual(dueTaskReminders([{ ...task, completed: true }, { ...task, reminderSentFor: due }], due - 1, 10), []);
  assert.equal(dueTaskReminders([{ ...task, reminderTime: '00:06', reminderSentFor: due }], due - 1, 10).length, 1);
});

