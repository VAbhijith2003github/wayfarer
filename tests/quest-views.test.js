const test=require('node:test');
const assert=require('node:assert/strict');
const {validQuestDate,questDisplayDate,questCalendarMonth,questWeekDays,shiftQuestDay}=require('../src/renderer/features/quest-views');
test('quest scheduling validates dates and uses existing completion and commitment dates',()=>{
 assert.equal(validQuestDate('2028-02-29'),true);assert.equal(validQuestDate('2027-02-29'),false);assert.equal(validQuestDate('2026-02-31'),false);
 const state={days:{'2026-11-03':{quests:['a']},'2026-11-06':{quests:['a']}}};
 assert.equal(questDisplayDate(state,{id:'a'}),'2026-11-06');
 assert.equal(questDisplayDate(state,{id:'b'}),'');
 assert.equal(questDisplayDate(state,{id:'a',completed:+new Date('2026-11-05T12:00:00')}),'2026-11-05');
 assert.equal(questDisplayDate(state,{id:'a',plannedDate:'2026-12-03',completed:+new Date('2026-11-05T12:00:00')}),'2026-12-03');
});
test('month grid and Monday agenda handle leap years and year boundaries',()=>{
 const days=questCalendarMonth('2028-02');assert.equal(days.length,42);assert.ok(days.includes('2028-02-29'));
 assert.equal(new Date(days[0]+'T12:00:00').getDay(),0);assert.equal(questCalendarMonth('2027-02').includes('2027-02-29'),false);
 assert.deepEqual(questWeekDays('2027-01-03'),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
 assert.equal(shiftQuestDay('2026-12-31',1),'2027-01-01');
});
