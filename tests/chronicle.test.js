const test = require('node:test');
const assert = require('node:assert/strict');
const { focusReport } = require('../src/renderer/features/chronicle');

test('date-range reports clip sessions at midnight and apply the project filter', () => {
  const minutes = n => n * 60000;
  const sessions = [
    { mode: 'focus', quest: 'a', start: +new Date(2026, 10, 5, 23, 45), duration: minutes(30) },
    { mode: 'focus', quest: 'b', start: +new Date(2026, 10, 6, 12), duration: minutes(40) },
    { mode: 'rest', start: +new Date(2026, 10, 6, 13), duration: minutes(5) }
  ];
  const quests = [{ id: 'a', title: 'Draft', project: 'writing' }, { id: 'b', title: 'Review', project: 'study' }];
  const today = focusReport(sessions, quests, '2026-11-06', '2026-11-06', 'writing');
  assert.equal(today.total, minutes(15));
  assert.equal(today.intervals, 1);
  assert.deepEqual(today.tasks.map(task => task.title), ['Draft']);
  assert.equal(today.buckets[0].duration, today.total);
  const range = focusReport(sessions, quests, '2026-11-05', '2026-11-06');
  assert.deepEqual(range.buckets.map(bucket => bucket.duration), [minutes(15), minutes(55)]);
  assert.equal(focusReport(sessions, quests, '2026-11-06', '2026-11-05'), null);
});

test('long focus ranges keep every calendar day and split focus at midnight', () => {
  const minutes = value => value * 60000;
  const start = +new Date('2026-11-30T23:45:00');
  const report = focusReport([{ mode: 'focus', start, duration: minutes(30) }], [], '2026-11-01', '2026-12-31');
  assert.equal(report.buckets.length, 61);
  assert.equal(report.total, minutes(30));
  assert.equal(report.buckets[0].duration, 0);
  assert.deepEqual(report.buckets.slice(29, 31).map(bucket => bucket.duration), [minutes(15), minutes(15)]);
});

test('new sessions retain the project at timer start and older sessions use the current project', () => {
  const { initialState, start, pause } = require('../src/domain/game');
  const state = initialState();
  const now = +new Date('2026-11-09T12:00:00');
  const task = { id: 'task', title: 'Write', project: 'first', focus: 0, target: 25 };
  state.quests = [task];
  assert.equal(start(state, task, 'focus', now), true);
  task.project = 'second';
  pause(state, now + 60000);
  state.sessions.push({ mode: 'focus', quest: task.id, start: now + 120000, duration: 120000 });
  const run = project => focusReport(state.sessions, state.quests, '2026-11-09', '2026-11-09', project);
  assert.equal(run('first').total, 60000);
  assert.equal(run('second').total, 120000);
  assert.equal(run('').tasks.length, 2);
  state.sessions.push({ mode: 'focus', quest: task.id, project: null, start: now + 240000, duration: 60000 });
  assert.equal(run('second').total, 120000);
  assert.equal(run('').tasks.find(task => task.project === null).duration, 60000);
});

test('long interactive ranges store only days with activity', () => {
  const start = +new Date('2026-01-01T23:45:00');
  const report = focusReport([{ mode: 'focus', start, duration: 1800000 }], [], '2026-01-01', '2026-12-31', '', true);
  assert.equal(report.dayCount, 365);
  assert.deepEqual(report.buckets, []);
  assert.deepEqual([...report.daily], [[0, 900000], [1, 900000]]);
});
