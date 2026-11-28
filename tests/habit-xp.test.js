const test=require('node:test');const assert=require('node:assert/strict');
const {initialState,dateKey,xpTotal,rankOf,tick,settleHabits,setHabitCheck,removeHabitTodayXP,habitXPStart}=require('../src/domain/game');
const noon=+new Date(2026,10,7,12);const tomorrow=+new Date(2026,10,8,0);
function sample(){const state=initialState();state.ledger=[{at:noon-86400000,amount:100,label:'Earlier progress'}];state.habitMonths={'2026-11':[{id:'read',name:'Read',checked:{},xpStart:'2026-11-07'}]};return state}
test('ticking earns once, unticking reverses the reward, and future days cannot earn',()=>{
 const state=sample();assert.equal(setHabitCheck(state,'2026-11','read','2026-11-07',true,noon),true);assert.equal(xpTotal(state),105);
 for(let i=0;i<8;i++)setHabitCheck(state,'2026-11','read','2026-11-07',true,noon+i);
 assert.equal(xpTotal(state),105);assert.equal(state.ledger.filter(e=>e.kind==='habit').length,1);
 setHabitCheck(state,'2026-11','read','2026-11-07',false,noon);assert.equal(xpTotal(state),100);
 assert.equal(setHabitCheck(state,'2026-11','read','2026-11-08',true,noon),false);assert.equal(xpTotal(state),100);
 assert.equal(setHabitCheck(state,'2026-11','read','2026-11-31',true,noon),false);
});
test('a missed day settles at midnight once, including after reopen, and can demote',()=>{
 const state=sample();settleHabits(state,tomorrow-1);assert.equal(xpTotal(state),100);
 tick(state,tomorrow);assert.equal(xpTotal(state),95);assert.equal(rankOf(xpTotal(state)),'Initiate');
 const reopened=JSON.parse(JSON.stringify(state));for(let i=0;i<5;i++)tick(reopened,tomorrow+1000*i);
 assert.equal(xpTotal(reopened),95);assert.equal(reopened.ledger.filter(e=>e.kind==='habit').length,1);
});
test('late correction replaces the penalty and past unticking restores it without duplicate awards',()=>{
 const state=sample();settleHabits(state,tomorrow);
 setHabitCheck(state,'2026-11','read','2026-11-07',true,tomorrow);assert.equal(xpTotal(state),105);
 setHabitCheck(state,'2026-11','read','2026-11-07',false,tomorrow);assert.equal(xpTotal(state),95);
 assert.equal(state.ledger.filter(e=>e.kind==='habit').length,1);
});
test('existing habits begin today and preserve older checks without retroactive penalties or rewards',()=>{
 const state=sample();delete state.habitMonths['2026-11'][0].xpStart;state.habitMonths['2026-11'][0].checked={'2026-11-01':true};
 state.habitMonths['2026-10']=[{id:'old',name:'Old habit',checked:{}}];settleHabits(state,noon);
 assert.equal(xpTotal(state),100);assert.equal(state.habitMonths['2026-11'][0].xpStart,'2026-11-07');
 setHabitCheck(state,'2026-11','read','2026-11-02',true,noon);assert.equal(xpTotal(state),100);
 settleHabits(state,tomorrow);assert.equal(xpTotal(state),95);
});
test('offline missed days are bounded by the month and new habits do not owe days before creation',()=>{
 const state=sample();settleHabits(state,+new Date(2026,11,2,12));assert.equal(state.ledger.filter(e=>e.kind==='habit').length,24);assert.equal(xpTotal(state),0);
 const later=sample();later.habitMonths['2026-11'][0].xpStart=habitXPStart('2026-11',noon);settleHabits(later,noon);assert.equal(xpTotal(later),100);
 assert.equal(habitXPStart('2026-12',noon),'2026-12-01');
});
test('removing a habit reverses today only and retains settled history without future charges',()=>{
 const state=sample();setHabitCheck(state,'2026-11','read','2026-11-07',true,noon);
 setHabitCheck(state,'2026-11','read','2026-11-08',true,tomorrow);assert.equal(xpTotal(state),110);
 removeHabitTodayXP(state,'2026-11','read',tomorrow);state.habitMonths['2026-11']=[];settleHabits(state,tomorrow+86400000);
 assert.equal(xpTotal(state),105);assert.equal(state.ledger.filter(e=>e.kind==='habit').length,1);
});
