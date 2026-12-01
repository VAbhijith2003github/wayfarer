const test=require('node:test');const assert=require('node:assert/strict');
const recurrence=require('../src/domain/recurrence');const {initialState,complete,commit,MINUTE}=require('../src/domain/game');
const now=+new Date('2026-11-09T12:00:00');
function sample(cadence='daily'){const state=initialState();state.recurringQuests=[{id:'r',title:'Read',area:'Mind',project:null,target:20,startDate:'2026-11-09',cadence,weekdays:[1,3,5],active:true}];return state}

test('calendar occurrences remain visible after the commitment cutoff without shifting explicit dates', () => {
 const state=sample(); state.settings.cutoff='06:00'; state.recurringQuests[0].reminderTime='15:00';
 assert.equal(require('../src/domain/game').dayInfo(state,now).key,'2026-11-10');
 recurrence.generate(state,now);
 const task=state.quests.find(task=>task.plannedDate==='2026-11-09');
 assert.ok(task); assert.equal(task.reminderTime,'15:00');
 assert.equal(recurrence.generate(state,now),false);
 recurrence.commitScheduled(state,now);
 assert.equal(state.days['2026-11-09'],undefined);
 assert.deepEqual(state.days['2026-11-10'].quests,['repeat-r-2026-11-10']);
 const future=sample(); future.settings.cutoff='06:00'; future.recurringQuests[0].startDate='2026-11-11';
 recurrence.generate(future,now);
 assert.equal(future.quests[0].plannedDate,'2026-11-11');
});
test('recurrence generates dated backlog occurrences without duplicates or automatic XP commitments',()=>{
 const state=sample();assert.equal(recurrence.generate(state,now),true);assert.equal(state.quests.length,60);assert.equal(recurrence.generate(state,now),false);assert.deepEqual(state.days,{});
 complete(state,state.quests[0],now);assert.equal(state.quests[1].completed,null);assert.equal(state.ledger.length,1);
 recurrence.generate(state,now+7*86400000);assert.equal(state.quests.length,67);
});
test('weekday, weekly, custom, and end-date schedules select the intended dates',()=>{
 for(const [cadence,count] of [['weekdays',44],['weekly',9],['custom',26]]){const state=sample(cadence);recurrence.generate(state,now);assert.equal(state.quests.length,count,cadence)}
 const state=sample();state.recurringQuests[0].endDate='2026-11-11';recurrence.generate(state,now);assert.deepEqual(state.quests.map(q=>q.plannedDate),['2026-11-09','2026-11-10','2026-11-11']);
});
test('pausing preserves history, commitments, focus and individual date overrides, and resume restores future occurrences',()=>{
 const state=sample();recurrence.generate(state,now);const rule=state.recurringQuests[0];
 state.quests[1].focus=MINUTE;state.quests[2].plannedDate='2026-12-20';commit(state,state.quests[3],now);
 recurrence.setActive(state,rule,false,now);assert.equal(state.quests[0].recurrenceHidden,undefined);assert.equal(state.quests[1].recurrenceHidden,undefined);assert.equal(state.quests[2].recurrenceHidden,undefined);assert.equal(state.quests[3].recurrenceHidden,undefined);assert.equal(state.quests[4].recurrenceHidden,true);
 recurrence.setActive(state,rule,true,now);assert.equal(state.quests[4].recurrenceHidden,false);assert.equal(state.quests.length,60);
});

test('resuming on a later day brings back today while leaving skipped past occurrences hidden',()=>{
 const state=sample();recurrence.generate(state,now);const rule=state.recurringQuests[0];recurrence.setActive(state,rule,false,now);
 recurrence.setActive(state,rule,true,now+5*86400000);assert.equal(state.quests.find(q=>q.occurrenceDate==='2026-11-14').recurrenceHidden,false);
 assert.equal(state.quests.find(q=>q.occurrenceDate==='2026-11-13').recurrenceHidden,true);
});

test("today's active repeats commit once and incur the regular missed-task penalty", () => {
 const state=sample();
 recurrence.generate(state,now);
 const day='2026-11-09';
 assert.equal(recurrence.commitScheduled(state,now),true);
 assert.equal(recurrence.commitScheduled(state,now),false);
 assert.deepEqual(state.days[day].quests,['repeat-r-'+day]);
 assert.equal(Object.keys(state.days).length,1);
 const cutoff=state.days[day].due;
 require('../src/domain/game').tick(state,cutoff);
 require('../src/domain/game').tick(state,cutoff+1);
 assert.equal(state.ledger.filter(entry=>entry.amount===-10).length,1);
});

test('reopening reconciles missed repeats once, including days outside the generation horizon', () => {
  const state = sample();
  const later = +new Date('2027-01-13T12:00:00');
  state.recurringQuests[0].endDate = '2027-01-12';
  recurrence.reconcileElapsed(state, now);
  recurrence.generate(state, now);
  recurrence.commitScheduled(state, now);
  state.quests.find(task => task.plannedDate === '2026-11-10').recurringCommitmentSkippedOn = '2026-11-10';
  assert.equal(recurrence.reconcileElapsed(state, later), true);
  const { tick } = require('../src/domain/game');
  tick(state, later);
  assert.equal(state.days['2026-11-10'], undefined);
  assert.deepEqual(state.days['2027-01-12'].quests, ['repeat-r-2027-01-12']);
  assert.equal(state.ledger.filter(entry => entry.amount === -10).length, 64);
  assert.equal(recurrence.reconcileElapsed(state, later), false);
  assert.equal(tick(state, later), false);
});

test('paused repeats are not backfilled on reopening', () => {
  const state = sample();
  recurrence.reconcileElapsed(state, now);
  recurrence.generate(state, now);
  recurrence.setActive(state, state.recurringQuests[0], false, now);
  recurrence.reconcileElapsed(state, +new Date('2026-11-12T12:00:00'));
  assert.deepEqual(state.days, {});
});
