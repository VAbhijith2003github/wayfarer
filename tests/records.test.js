const test = require('node:test');
const assert = require('node:assert/strict');
const { wayfarerContext } = require('../src/legacy/records');
const { initialState, MINUTE } = require('../src/domain/game');

const now = +new Date(2026, 10, 6, 13);
function sample() {
  const state = initialState();
  state.journal = { '2025-02-03': 'The blue notebook contains the word Snapdragon.', '2026-11-05': 'I worked on guitar.' };
  state.journalBlocks = { '2026-11-04': [
    { type: 'heading', text: 'Rehearsal' }, { type: 'check', text: 'Tune the guitar', checked: true }
  ] };
  state.projects.push({ id: 'music', name: 'Music' });
  state.quests.push({ id: 'guitar', title: 'Practice guitar', area: 'Craft', project: 'music',
    target: 30, focus: 30 * MINUTE, completed: +new Date(2026, 10, 5, 11),
    penance: { note: 'Reduce interruptions.', cleared: +new Date(2026, 10, 5, 12) } });
  state.sessions.push({ quest: 'guitar', mode: 'focus', start: +new Date(2026, 10, 4, 23, 50), duration: 30 * MINUTE });
  state.ledger.push({ at: now, amount: 20, label: 'Practice guitar' });
  return state;
}

test('finds an old journal entry by topic and by explicit date', () => {
  assert.match(wayfarerContext(sample(), 'What did I write about the blue notebook?', now).split('\n')[1], /2025-02-03.*Snapdragon/);
  const context = wayfarerContext(sample(), 'Show my journal entry for 2025-02-03', now);
  assert.match(context, /Snapdragon/);
  assert.doesNotMatch(context, /2026-11/);
});

test('reads rich blocks and reuses the previous date on a follow-up', () => {
  const state = sample();
  state.conversation = [{ speaker: 'you', text: 'What was in my journal on 2026-11-04?' }];
  const context = wayfarerContext(state, 'And what did I check off?', now);
  assert.match(context, /2026-11-04 Journal \/ Rehearsal: \[done\] Tune the guitar/);
  assert.doesNotMatch(context, /Snapdragon/);
});

test('uses date-filtered project and task focus totals', () => {
  const context = wayfarerContext(sample(), 'How much time did I spend on Practice guitar yesterday?', now);
  assert.match(context, /Totals: 20 focus min/);
  assert.match(context, /Task focus \/ Practice guitar: 20 min/);
  assert.match(context, /Music: 20 min focus/);
});

test('includes XP and penance and does not load records for greetings', () => {
  assert.match(wayfarerContext(sample(), 'What is my XP?', now), /Current overall XP: 20/);
  assert.match(wayfarerContext(sample(), 'What did I write in my guitar Penance?', now), /Reduce interruptions/);
  assert.equal(wayfarerContext(sample(), 'How are you?', now), '');
});

test('habit records use only checked dates within the requested period', () => {
  const state = sample();
  state.habitMonths = {
    '2026-11': [{ id: 'read', name: 'Read daily', checked: { '2026-11-04': true, '2026-11-05': true, '2026-11-06': false } }],
    '2026-10': [{ id: 'old', name: 'Old routine', checked: { '2026-10-05': true } }]
  };
  const context = wayfarerContext(state, 'Which habits did I check on 2026-11-05?', now);
  assert.match(context, /Read daily.*1 check-ins.*2026-11-05/);
  assert.doesNotMatch(context, /2026-11-04|Old routine/);
});

test('planned quests are available to Jin on their scheduled day', () => {
 const state=sample();state.quests.push({id:'future',title:'Prepare the studio',plannedDate:'2026-12-10',area:'Craft',target:25,focus:0});
 assert.match(wayfarerContext(state,'Which tasks are planned for 2026-12-10?',now),/Prepare the studio.*planned 2026-12-10/);
 assert.doesNotMatch(wayfarerContext(state,'Which tasks are planned for 2026-12-09?',now),/Prepare the studio/);
});

test('Jin can read the current coin wallet and owned rewards',()=>{
 const rules=require('../src/legacy/rewards');const state=sample();state.quests[0].completed=now;state.ledger[0].at=now;state.ledger[0].questId='guitar';rules.sync(state,now);rules.buy(state,'lantern',now);
 const context=wayfarerContext(state,'Which rewards and coins do I have?',now);
 assert.match(context,/5 spendable coins/);assert.match(context,/Stone lantern/);
});

test('wallet and collection remain in Jin context when many coin transactions match the query',()=>{
 const rules=require('../src/legacy/rewards');const state=sample();
 for(let i=0;i<45;i++){state.quests.push({id:'reward-'+i,title:'Reward quest '+i,area:'Mind',target:25,focus:0,completed:now+i});state.ledger.push({at:now+i,questId:'reward-'+i,amount:20,label:'Reward quest '+i})}
 rules.sync(state,now);for(const item of rules.catalog)assert.ok(rules.buy(state,item.id,now).item);
 const context=wayfarerContext(state,'Which rewards and coins do I have?',now);
 assert.match(context,/Current coin wallet/);assert.match(context,/85 spendable coins/);assert.match(context,/Koi pond/);assert.match(context,/Temple courtyard/);assert.ok(context.length<=1200);
});
