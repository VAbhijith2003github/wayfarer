'use strict';
const rewards=(()=>{
 const game=typeof module!=='undefined'?require('../domain/game'):{dateKey,xpTotal};
 const catalog=[
  {id:'lantern',group:'camp',name:'Stone lantern',cost:30,description:'A warm light beside the path.'},
  {id:'bonsai',group:'camp',name:'Patient bonsai',cost:50,description:'A small tree, shaped by steady care.'},
  {id:'pond',group:'camp',name:'Koi pond',cost:90,description:'Still water and a little movement.'},
  {id:'tea',group:'camp',name:'Tea corner',cost:70,description:'A place to pause between quests.'},
  {id:'rain',group:'sound',name:'Rain shelter',cost:30,description:'Soft, filtered rainfall noise.'},
  {id:'forest',group:'sound',name:'Forest clearing',cost:35,description:'Wind with gentle synthesized bird tones.'},
  {id:'sea',group:'sound',name:'Quiet shore',cost:40,description:'Slow ocean-like swells.'},
  {id:'temple',group:'sound',name:'Temple courtyard',cost:45,description:'Resonant bowls over a quiet breeze.'}
 ];
 const dyes=[{id:'natural',name:'Original cloth',color:null},{id:'ink',name:'Ink',color:'#354048'},{id:'moss',name:'Moss',color:'#526b5b'},{id:'indigo',name:'Indigo',color:'#425a79'},{id:'umber',name:'Umber',color:'#826450'},{id:'maple',name:'Maple',color:'#914e45'}];
 const defaultCamp=()=>({mood:'mist',positions:{lantern:{x:.15,y:.89,scale:1},bonsai:{x:.36,y:.88,scale:1},pond:{x:.64,y:.93,scale:1},tea:{x:.85,y:.88,scale:1}}});
 const tiers=[{id:'traveler',name:'Traveler',rank:0,color:'#8c9d94'},{id:'scout',name:'Scout',rank:1,color:'#7f9c83'},
  {id:'vanguard',name:'Vanguard',rank:2,color:'#788faa'},{id:'guardian',name:'Guardian',rank:3,color:'#b28477'},{id:'legend',name:'Legend',rank:4,color:'#c3aa73'}];
 const titleCatalog=[{id:'traveler',name:'Traveler',description:'Your journey begins here.'},
  {id:'scholar',name:'Quiet Scholar',description:'5 Mind quests or 7 reading check-ins.',test:s=>s.mind>=5||s.reading>=7},
  {id:'artisan',name:'Steady Hand',description:'5 Craft quests completed.',test:s=>s.craft>=5},
  {id:'ritual',name:'Keeper of Rituals',description:'20 habit check-ins.',test:s=>s.habits>=20},
  {id:'wayfarer',name:'Wayfarer',description:'10 quests completed.',test:s=>s.quests>=10},
  {id:'stillness',name:'Stillwater',description:'120 minutes of logged focus.',test:s=>s.focus>=120}];
 const memoryCatalog=[{id:'first',name:'The first step',description:'Complete your first quest.',test:(s,r)=>s.quests>=1},
  {id:'hour',name:'An hour of stillness',description:'Log 60 minutes of focus.',test:s=>s.focus>=60},
  {id:'ritual',name:'A small ritual',description:'Record 7 habit check-ins.',test:s=>s.habits>=7},
  {id:'path',name:'The path takes shape',description:'Complete 25 quests.',test:s=>s.quests>=25},
  {id:'summit',name:'Beyond the ridge',description:'Reach Legend rank.',test:(s,r)=>r.bestRank>=4}];
 const key=value=>game.dateKey(value);
 const shift=(day,n)=>{const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n);return key(d)};
 const weekOf=day=>shift(day,-(new Date(day+'T12:00:00').getDay()+6)%7);
 function stats(data,from='',through=key(Date.now()),now=Date.now()){
  if(through>key(now))through=key(now);
  const inside=day=>day&&day>=from&&day<=through;
  const quests=data.quests.filter(q=>!q.deletedAt&&q.completed&&inside(key(q.completed)));
  let habits=0,reading=0;const unique=new Set();
  for(const [month,rows]of Object.entries(data.habitMonths??{}))for(const h of rows)for(const [day,checked]of Object.entries(h.checked??{})){
   const id=JSON.stringify([month,h.id,day]);if(!checked||!day.startsWith(month+'-')||!inside(day)||unique.has(id))continue;unique.add(id);habits++;if(/\b(read(?:ing)?|books?|study|learn(?:ing)?)\b/i.test(h.name))reading++;
  }
  const start=from?+new Date(from+'T00:00:00'):-Infinity;const finish=new Date(through+'T00:00:00');finish.setDate(finish.getDate()+1);
  const focus=data.sessions.reduce((n,s)=>s.mode==='focus'?n+Math.max(0,Math.min(s.start+s.duration,+finish)-Math.max(s.start,start)):n,0)/60000;
  return {quests:quests.length,mind:quests.filter(q=>q.area==='Mind').length,craft:quests.filter(q=>q.area==='Craft').length,habits,reading,focus};
 }
 function wallet(data){
  const r=data.rewards;const creditIds=new Set();let credits=0;let refunds=0;
  for(const credit of r?.coinCredits??[]){if(!creditIds.has(credit.id)&&Number.isInteger(credit.amount)&&credit.amount>0){creditIds.add(credit.id);if(credit.kind==='refund')refunds+=credit.amount;else credits+=credit.amount}}
  let earned=25+credits+refunds;const sources=new Set();
  const questAwards=new Set(),legacyAwards=new Set();
  for(const e of data.ledger){if(e.amount<=0)continue;if(e.questId)questAwards.add(e.questId);else if(e.amount===20||e.amount===25)legacyAwards.add(JSON.stringify([e.at,e.label]))}
  for(const q of data.quests){if(q.deletedAt||!q.completed)continue;const award=questAwards.has(q.id)||legacyAwards.has(JSON.stringify([q.completed,q.title]));if(award&&!sources.has('q:'+q.id)){earned+=10;sources.add('q:'+q.id)}}
  for(const e of data.ledger){let id='';let value=0;if(e.kind==='habit'&&e.amount>0){id=JSON.stringify(['h',e.habitMonth,e.habitId,e.habitDay]);value=1}
   else if(e.amount===10&&/^\d{4}-\d{2}-\d{2} · all quests cleared$/.test(e.label)){id='day:'+e.label.slice(0,10);value=2}
   if(id&&!sources.has(id)){earned+=value;sources.add(id)}
  }
  const spent=(r?.spends??[]).reduce((n,t)=>n+t.cost,0);return {earned,spent,credits,refunds,balance:Math.max(0,earned-spent),debt:Math.max(0,spent-earned)};
 }
 function sync(data,now=Date.now()){
  let changed=false;
  if(!data.rewards){data.rewards={version:1,startedAt:now,bestRank:0,owned:[],placed:[],equipped:{armor:'traveler',sword:'traveler',emblem:'traveler',title:'traveler'},titles:['traveler'],memories:{},goals:{},seals:{},personal:[],redemptions:[],spends:[]};changed=true}
  const r=data.rewards;if(!r.campLayout){r.campLayout=defaultCamp();changed=true}if(!r.equipped.dye){r.equipped.dye='natural';changed=true}
  const tier=Math.floor(game.xpTotal(data)/100);if(tier>r.bestRank){r.bestRank=tier;changed=true}
  const s=stats(data,'',key(now),now);
  for(const title of titleCatalog)if(!r.titles.includes(title.id)&&title.test?.(s)){r.titles.push(title.id);changed=true}
  for(const memory of memoryCatalog)if(!r.memories[memory.id]&&memory.test(s,r)){r.memories[memory.id]={at:now,reflection:'',model:''};changed=true}
  for(const week of [weekOf(key(now)),shift(weekOf(key(now)),-7)]){
   const goal=r.goals[week]??{quests:5,focus:120,habits:7};const weekly=stats(data,week,shift(week,6),now);const prior=stats(data,shift(week,-7),shift(week,-1),now);
   const awards=[['quests',weekly.quests>=goal.quests],['focus',weekly.focus>=goal.focus],['habits',weekly.habits>=goal.habits],['growth',prior.habits>0&&weekly.habits>=7&&weekly.habits>prior.habits]];
   for(const [type,met]of awards){const id=week+':'+type;if(met&&!r.seals[id]){r.seals[id]={week,type,at:now,metrics:{...weekly},goal:{...goal}};changed=true}}
  }
  return changed;
 }
 function buy(data,id,now=Date.now()){
  sync(data,now);const r=data.rewards;const item=catalog.find(i=>i.id===id);if(!item)return {error:'Unknown reward.'};
  if(r.owned.includes(id))return {error:'This reward is already yours.'};if(wallet(data).balance<item.cost)return {error:'Earn a few more coins before unlocking this reward.'};
  r.spends.push({id:'shop:'+id+':'+now+':'+r.spends.length,itemId:id,kind:'shop',cost:item.cost,at:now,label:item.name});r.owned.push(id);if(item.group==='camp')r.placed.push(id);return {item};
 }
 function equip(data,slot,id){
  const r=data.rewards;
  if(slot==='dye'){if(!dyes.some(d=>d.id===id))return false;r.equipped.dye=id;return true}
  if(slot==='title'){if(!r.titles.includes(id))return false;r.equipped.title=id;return true}
  if(!['armor','sword','emblem'].includes(slot))return false;const tier=tiers.find(t=>t.id===id);if(!tier||r.bestRank<tier.rank)return false;r.equipped[slot]=id;return true;
 }
 function redeem(data,id,now=Date.now()){
  sync(data,now);const r=data.rewards;const item=r.personal.find(i=>i.id===id);if(!item)return {error:'This personal reward is no longer available.'};
  if(wallet(data).balance<item.cost)return {error:'You need more coins for this reward.'};
  const record={id:'personal:'+now+':'+r.redemptions.length,itemId:id,name:item.name,description:item.description,cost:item.cost,at:now,enjoyed:null};
  r.redemptions.push(record);r.spends.push({id:record.id,cost:item.cost,at:now,label:item.name});return {record};
 }
 function returnItem(data,id,now=Date.now()){
  sync(data,now);const r=data.rewards;const item=catalog.find(i=>i.id===id);
  if(!item||!r.owned.includes(id))return {error:'This item is not in your collection.'};
  const spend=[...r.spends].reverse().find(t=>!t.refundedAt&&(t.itemId===id||t.id==='shop:'+id));
  if(!spend)return {error:'The original purchase could not be found.'};
  const creditId='return:'+spend.id;r.coinCredits??=[];
  if(r.coinCredits.some(c=>c.id===creditId))return {error:'This purchase was already returned.'};
  r.coinCredits.push({id:creditId,kind:'refund',amount:spend.cost,at:now,label:'Returned '+item.name});spend.refundedAt=now;
  r.owned=r.owned.filter(key=>key!==id);r.placed=r.placed.filter(key=>key!==id);
  if(data.settings.focusSound===id)data.settings.focusSound='off';
  return {item,amount:spend.cost};
 }
 function setCampPosition(data,id,position){
  const r=data.rewards;if(!r?.owned.includes(id)||!catalog.some(i=>i.id===id&&i.group==='camp'))return false;
  const current=r.campLayout.positions[id];if(!current)return false;
  const next={...current,...position};if(!['x','y','scale'].every(k=>Number.isFinite(next[k])))return false;
  next.scale=Math.max(.65,Math.min(1.45,next.scale));const edge=.1*next.scale+.02;next.x=Math.max(edge,Math.min(1-edge,next.x));next.y=Math.max(.52,Math.min(.97,next.y));
  r.campLayout.positions[id]=next;return true;
 }
 function titleProgress(data,id,now=Date.now()){
  const s=stats(data,'',key(now),now);const values={traveler:{value:1,target:1,label:'Journey started'},scholar:s.mind/5>=s.reading/7?{value:s.mind,target:5,label:'Mind quests'}:{value:s.reading,target:7,label:'Reading check-ins'},artisan:{value:s.craft,target:5,label:'Craft quests'},ritual:{value:s.habits,target:20,label:'Habit check-ins'},wayfarer:{value:s.quests,target:10,label:'Quests completed'},stillness:{value:Math.floor(s.focus),target:120,label:'Focus minutes'}};
  return values[id]??values.traveler;
 }
 function valid(r){
  if(!r)return true;const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);const text=v=>typeof v==='string';const num=v=>Number.isFinite(v);
  if(r.campLayout&&(!obj(r.campLayout)||!['mist','dawn','night'].includes(r.campLayout.mood)||!obj(r.campLayout.positions)||!['lantern','bonsai','pond','tea'].every(id=>{const p=r.campLayout.positions[id];return obj(p)&&num(p.x)&&p.x>=.06&&p.x<=.94&&num(p.y)&&p.y>=.52&&p.y<=.97&&num(p.scale)&&p.scale>=.65&&p.scale<=1.45})))return false;
  if(r.equipped?.dye&&!dyes.some(d=>d.id===r.equipped.dye))return false;
  if(r.coinCredits&&(!Array.isArray(r.coinCredits)||!r.coinCredits.every(c=>obj(c)&&text(c.id)&&text(c.label)&&Number.isInteger(c.amount)&&c.amount>0&&num(c.at))||new Set(r.coinCredits.map(c=>c.id)).size!==r.coinCredits.length))return false;
  return obj(r)&&r.version===1&&num(r.bestRank)&&r.bestRank>=0&&obj(r.equipped)&&['armor','sword','emblem','title'].every(k=>text(r.equipped[k]))&&
   ['owned','placed','titles'].every(k=>Array.isArray(r[k])&&r[k].every(text))&&obj(r.memories)&&Object.values(r.memories).every(m=>obj(m)&&num(m.at)&&text(m.reflection)&&text(m.model))&&
   obj(r.goals)&&Object.values(r.goals).every(g=>obj(g)&&['quests','focus','habits'].every(k=>Number.isInteger(g[k])&&g[k]>0))&&obj(r.seals)&&Object.values(r.seals).every(s=>obj(s)&&text(s.week)&&text(s.type)&&num(s.at))&&
   Array.isArray(r.personal)&&r.personal.every(p=>obj(p)&&text(p.id)&&text(p.name)&&text(p.description)&&Number.isInteger(p.cost)&&p.cost>0)&&
   Array.isArray(r.redemptions)&&r.redemptions.every(t=>obj(t)&&text(t.id)&&text(t.name)&&text(t.description)&&Number.isInteger(t.cost)&&t.cost>0&&num(t.at))&&
   Array.isArray(r.spends)&&r.spends.every(t=>obj(t)&&text(t.id)&&text(t.label)&&Number.isInteger(t.cost)&&t.cost>0&&num(t.at))&&new Set(r.spends.map(t=>t.id)).size===r.spends.length;
 }
 return {catalog,tiers,dyes,defaultCamp,returnItem,setCampPosition,titleProgress,titleCatalog,memoryCatalog,stats,wallet,sync,buy,equip,redeem,valid,weekOf,shift};
})();
if(typeof module!=='undefined')module.exports=rewards;





