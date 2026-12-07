const test=require('node:test');const assert=require('node:assert/strict');const rewards=require('../src/domain/rewards');
const {initialState,complete,undoCompletion,setHabitCheck,dateKey}=require('../src/domain/game');
const now=+new Date(2026,10,7,12);
function sample(count=10){const s=initialState();for(let i=0;i<count;i++){const q={id:'q'+i,title:'Quest '+i,target:25,focus:0,completed:null};s.quests.push(q);complete(s,q,now-10000+i)}return s}
test('coins derive from unique progress, purchases debit once, and corrections preserve owned rewards with a spend shortfall',()=>{
 const s=sample(1);rewards.sync(s,now);assert.equal(rewards.wallet(s).balance,35);assert.ok(rewards.buy(s,'lantern',now).item);assert.equal(rewards.wallet(s).balance,5);
 assert.ok(rewards.buy(s,'lantern',now).error);assert.equal(s.rewards.spends.length,1);undoCompletion(s,s.quests[0]);rewards.sync(s,now);
 assert.equal(rewards.wallet(s).balance,0);assert.equal(rewards.wallet(s).debt,5);assert.ok(s.rewards.owned.includes('lantern'));
 complete(s,s.quests[0],now);assert.equal(rewards.wallet(s).balance,5);
});
test('habit rewards earn one coin and unticking removes it without farming',()=>{
 const s=initialState();s.habitMonths={'2026-11':[{id:'h',name:'Read',checked:{},xpStart:'2026-11-07'}]};rewards.sync(s,now);
 for(let i=0;i<5;i++){setHabitCheck(s,'2026-11','h','2026-11-07',true,now);assert.equal(rewards.wallet(s).balance,26);setHabitCheck(s,'2026-11','h','2026-11-07',false,now);assert.equal(rewards.wallet(s).balance,25)}
});
test('rank appearances, titles and memories remain unlocked after demotion and can be equipped independently',()=>{
 const s=sample(25);rewards.sync(s,now);s.rewards.titles.push('scholar');rewards.sync(s,now);assert.ok(s.rewards.bestRank>=4);assert.ok(s.rewards.memories.summit);assert.ok(s.rewards.titles.includes('scholar'));assert.ok(s.rewards.titles.includes('artisan'));
 assert.equal(rewards.equip(s,'armor','guardian'),true);assert.equal(rewards.equip(s,'sword','legend'),true);assert.equal(rewards.equip(s,'emblem','vanguard'),true);assert.equal(rewards.equip(s,'title','scholar'),true);
 for(const q of s.quests)undoCompletion(s,q);rewards.sync(s,now);assert.ok(s.rewards.memories.summit);assert.equal(s.rewards.equipped.sword,'legend');assert.ok(s.rewards.titles.includes('scholar'));
});
test('personal rewards spend per redemption, record immutable prices, and insufficient balances are rejected',()=>{
 const s=sample();rewards.sync(s,now);s.rewards.personal=[{id:'book',name:'New book',description:'A quiet afternoon',cost:40}];
 const first=rewards.redeem(s,'book',now).record;assert.equal(rewards.wallet(s).balance,85);s.rewards.personal[0].cost=50;
 assert.equal(first.cost,40);assert.ok(rewards.redeem(s,'book',now+1).record);assert.ok(rewards.redeem(s,'book',now+2).error);assert.equal(s.rewards.redemptions.length,2);
});
test('weekly seals respect custom goals, cap future check-ins, and remain collected after corrections',()=>{
 const s=sample(2);const week=rewards.weekOf(dateKey(now));rewards.sync(s,now);s.rewards.goals[week]={quests:2,focus:10,habits:2};
 s.sessions=[{mode:'focus',quest:'q0',start:now-12*60000,duration:11*60000}];s.habitMonths={'2026-11':[{id:'h',name:'Read',checked:{'2026-11-05':true,'2026-11-06':true,'2026-11-08':true}}]};
 rewards.sync(s,now);assert.equal(rewards.stats(s,week,rewards.shift(week,6),now).habits,2);for(const type of ['quests','focus','habits'])assert.ok(s.rewards.seals[week+':'+type]);
 s.sessions=[];s.habitMonths={};rewards.sync(s,now);assert.ok(s.rewards.seals[week+':focus']);assert.equal(rewards.sync(s,now),false);
});
test('serialized reward state validates and malformed purchases are rejected before restore',()=>{
 const s=sample();rewards.sync(s,now);rewards.buy(s,'rain',now);assert.equal(rewards.valid(JSON.parse(JSON.stringify(s.rewards))),true);
 s.rewards.spends[0].cost=-100;assert.equal(rewards.valid(s.rewards),false);
});

test('saved test credits add coins once, survive serialization, and never change XP or quests',()=>{
 const s=sample(1);rewards.sync(s,now);const before=rewards.wallet(s).balance;const progress=JSON.stringify({quests:s.quests,ledger:s.ledger});
 s.rewards.coinCredits=[{id:'test-credit',amount:1000,at:now,label:'Test coins'}];assert.equal(rewards.wallet(s).balance,before+1000);assert.equal(rewards.valid(s.rewards),true);
 const copy=JSON.parse(JSON.stringify(s));assert.equal(rewards.wallet(copy).balance,before+1000);assert.equal(JSON.stringify({quests:s.quests,ledger:s.ledger}),progress);
 copy.rewards.coinCredits.push({...copy.rewards.coinCredits[0]});assert.equal(rewards.wallet(copy).balance,before+1000);assert.equal(rewards.valid(copy.rewards),false);
});
