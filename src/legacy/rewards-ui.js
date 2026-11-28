'use strict';
let rewardTab='camp';
const rewardTabs={camp:'Camp',character:'Character',titles:'Titles',memories:'Memories',sounds:'Soundscapes',personal:'Personal',weekly:'Weekly seals'};
const memoryRequests=new Map();
function rewardArt(id){
 const art={
 lantern:'<path d="M35 106h130M86 102V71h28v31M77 70h46l-5-28H82Z"/><path d="m65 42 35-22 35 22ZM91 19h18M88 53h24v12H88Z"/><circle cx="100" cy="59" r="5" fill="var(--accent)" stroke="none"/>',
 bonsai:'<path d="M40 103h120M73 89l6 14h43l6-14ZM98 88c-10-22 15-24 3-45m-2 23L79 51m22 5 25-13"/><path d="M54 48c-12-17 13-28 26-16-4-24 28-32 39-10 16-13 39 8 23 23 22 10 5 25-14 17-13 17-38 10-38-2-21 13-46 4-36-12Z" fill="var(--moss)" fill-opacity=".22"/>',
 pond:'<ellipse cx="100" cy="80" rx="75" ry="27" fill="var(--moss)" fill-opacity=".15"/><ellipse cx="100" cy="80" rx="56" ry="17" stroke-dasharray="30 12"/><path d="M68 79q14-16 28 0-13 15-28 0l-9 8v-15ZM115 86q12-15 23-1-12 12-23 1l-8 7v-13Z" fill="var(--accent)" fill-opacity=".8"/><path d="m32 64 7-19 10 4 4 12m92-3 9-20 11 5 7 20"/>',
 tea:'<path d="M37 91h129M45 91v16m112-16v16M67 71h63v20H67Z"/><path d="M77 69V49h24v20m0-16c22-8 22 20 0 12M118 79h26v-9h-26m14-5q-10-8 0-17m-45-6q-8-10 1-21"/><ellipse cx="89" cy="49" rx="12" ry="4"/>',
 rain:'<path d="M38 52q-13-21 13-29 19-30 42-9 31-21 44 9 31-2 25 29Z"/><path d="m54 68-7 16m34-16-7 16m34-16-7 16m34-16-7 16M28 104q30-12 59 0t76 0"/>',
 forest:'<path d="m23 89 28-49 28 49Zm35-27 38-55 38 55-16-3 29 39H64l26-39M39 91v20m56-18v18m37-26 23-39 24 39Zm23 0v26M27 111h154"/>',
 sea:'<circle cx="142" cy="35" r="15"/><path d="M21 69q30-22 58 0t58 0 46 0M21 86q30-22 58 0t58 0 46 0M21 103q30-22 58 0t58 0 46 0"/>',
 temple:'<path d="M31 101h138M42 101V61h116v40M30 62l70-41 70 41ZM68 100V70h64v30M88 27v-9h24v9M63 45h74"/><path d="M72 104q28-17 56 0"/>',
 first:'<path d="M12 111q50-67 104-20T194 70M0 81l48-38 39 28 38-51 75 61"/><circle cx="154" cy="29" r="14"/>',
 hour:'<circle cx="100" cy="58" r="40"/><path d="M100 27v31l22 13M24 111h152"/><circle cx="100" cy="58" r="3"/>',
 ritual:'<path d="M41 103h118M69 97V54h62v43M82 54V34h36v20M93 34q-12-14 7-29 16 16 4 29"/><path d="M83 69h34v20H83Z" fill="var(--accent)" fill-opacity=".3"/>',
 path:'<path d="M75 120q78-29 19-48t31-37M8 84l47-44 42 28 46-49 49 57M15 108h35m105 0h30"/><circle cx="160" cy="21" r="9"/>',
 summit:'<path d="m12 110 48-59 18 20 40-59 70 98ZM78 71l39-15 19 10m-22-49 13 9 3 21"/><circle cx="38" cy="25" r="11"/>'
 };
 return `<svg class="reward-art" viewBox="0 0 200 120" role="img" aria-label="${escapeHtml(id)}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${art[id]??art.first}</svg>`;
}
function rewardEmblem(id){
 const shapes={traveler:'<path d="m12 3 7 9-7 9-7-9Z"/>',scout:'<path d="M5 17Q3 4 19 3q1 15-14 14Zm0 0L16 6"/>',vanguard:'<path d="m12 3 9 9-9 9-9-9Zm0 5 4 4-4 4-4-4Z"/>',guardian:'<path d="M12 3 21 7v6q-1 6-9 9-8-3-9-9V7Zm-4 9 3 3 5-6"/>',legend:'<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3"/>'};
 return `<svg viewBox="0 0 24 24" class="reward-emblem" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${shapes[id]??shapes.traveler}</svg>`;
}
function rewardCharacter(equipped){return characterStudioArt(equipped)}
function rewardsCampScene(data){return campSceneMarkup(data,false)}
function rewardsPage(now=Date.now()){
 return heading('A place for your progress','Rewards','Choose your look, arrange your camp, and find something worth working toward.')+rewardSummaryMarkup()+
 `<div class="reward-tabs" role="group" aria-label="Reward collection">${Object.entries(rewardTabs).map(([key,label])=>`<button type="button" data-reward-action="tab" data-reward-id="${key}" aria-pressed="${rewardTab===key}">${label}</button>`).join('')}</div>`+
 (rewardTab==='camp'?rewardShop('camp'):rewardTab==='sounds'?rewardShop('sound'):rewardTab==='character'?rewardWardrobe():rewardTab==='titles'?rewardTitles():rewardTab==='memories'?rewardMemories():rewardTab==='personal'?rewardPersonal():rewardWeekly(now));
}
function rewardShop(group){return studioShop(group)}
function rewardWardrobe(){return studioWardrobe()}
function rewardTitles(){return studioTitles()}
function rewardMemories(){
 const r=state.rewards;return `<div class="reward-intro"><h2>Milestones worth keeping</h2><p class="muted small">Illustrated memories of your progress. Open an earned card to request a reflection from Jin using your local model.</p></div><div class="reward-memory-grid">${rewards.memoryCatalog.map(m=>{const earned=r.memories[m.id];return `<button type="button" class="card memory-card ${earned?'':'reward-locked'}" data-reward-action="memory" data-reward-id="${m.id}" ${earned?'':'disabled'}>${rewardArt(m.id)}<span class="eyebrow">${earned?'Collected '+escapeHtml(new Date(earned.at).toLocaleDateString()):'Still ahead'}</span><h3>${m.name}</h3><p class="muted small">${m.description}</p>${earned?'<span class="memory-open">Open memory ↗</span>':''}</button>`}).join('')}</div>`;
}
function rewardPersonal(){
 const r=state.rewards;return `<header class="row between reward-intro"><div><h2>Rewards that matter to you</h2><p class="muted small">Choose your own celebrations. Redeeming spends coins and records a promise to yourself; mark it enjoyed when you follow through.</p></div><button type="button" class="primary" data-reward-action="personal-add">＋ Create reward</button></header>
 <div class="reward-personal-grid">${r.personal.map(p=>`<article class="card"><span class="eyebrow">${p.cost} coins</span><h3>${escapeHtml(p.name)}</h3><p class="muted small">${escapeHtml(p.description)}</p><div class="actions"><button type="button" data-reward-action="redeem" data-reward-id="${escapeHtml(p.id)}" ${rewards.wallet(state).balance<p.cost?'disabled':''}>Redeem</button><button type="button" data-reward-action="personal-edit" data-reward-id="${escapeHtml(p.id)}">Edit</button><button type="button" data-reward-action="personal-remove" data-reward-id="${escapeHtml(p.id)}">Remove</button></div></article>`).join('')||'<article class="card reward-empty"><h3>Your first celebration</h3><p class="muted small">A new book, a movie night, or a favorite meal. Give it a coin price and something to look forward to.</p><button type="button" data-reward-action="personal-add">Create a personal reward</button></article>'}</div>
 <section class="card reward-redemptions"><h3>Your celebrations</h3>${[...r.redemptions].reverse().map(t=>`<div class="redemption-row"><div><strong>${escapeHtml(t.name)}</strong><div class="small muted">${t.cost} coins · ${escapeHtml(new Date(t.at).toLocaleDateString())} · ${t.enjoyed?'Enjoyed':'Ready to enjoy'}</div></div>${t.enjoyed?'<span class="gold small">✓ Celebrated</span>':`<button type="button" data-reward-action="enjoy" data-reward-id="${escapeHtml(t.id)}">Mark enjoyed</button>`}</div>`).join('')||'<p class="muted small">Your redeemed rewards will appear here.</p>'}</section>`;
}
function rewardWeekly(now){
 const r=state.rewards;const week=rewards.weekOf(dateKey(now));const goal=r.goals[week]??{quests:5,focus:120,habits:7};const stats=rewards.stats(state,week,rewards.shift(week,6));const prior=rewards.stats(state,rewards.shift(week,-7),rewards.shift(week,-1));
 const seals={quests:'Seal of Commitment',focus:'Seal of Stillness',habits:'Seal of Ritual',growth:'Seal of Growth'};
 return `<header class="row between reward-intro"><div><span class="eyebrow">Week of ${escapeHtml(week)}</span><h2>Small promises, kept</h2><p class="muted small">Goals are weekly totals. Earned seals stay in your collection when goals or progress change.</p></div><button type="button" data-reward-action="goals">Set weekly goals</button></header>
 <div class="reward-weekly-grid">${[['quests','Quests completed'],['focus','Focus minutes'],['habits','Habit check-ins']].map(([key,label])=>`<article class="card"><span class="eyebrow">${label}</span><strong class="weekly-number">${Math.floor(stats[key])}<small> / ${goal[key]}</small></strong><progress value="${Math.min(stats[key],goal[key])}" max="${goal[key]}" aria-label="${label} goal"></progress><p class="small ${r.seals[week+':'+key]?'gold':'muted'}">${r.seals[week+':'+key]?'✓ '+seals[key]:'Keep going toward your weekly seal.'}</p></article>`).join('')}</div>
 <p class="muted small reward-growth">Habit check-ins: ${stats.habits} this week · ${prior.habits} last week. The Seal of Growth requires at least 7 check-ins and an improvement over a nonempty previous week.</p>
 <section class="card"><h3>Your seal collection</h3><div class="seal-collection">${Object.values(r.seals).sort((a,b)=>b.week.localeCompare(a.week)||a.type.localeCompare(b.type)).map(s=>`<article class="weekly-seal">${rewardEmblem(s.type==='growth'?'legend':'guardian')}<strong>${seals[s.type]??'Weekly seal'}</strong><small class="muted">Week of ${escapeHtml(s.week)}</small></article>`).join('')||'<p class="muted small">Meet a weekly goal to collect your first seal.</p>'}</div></section>`;
}
function editPersonalReward(existing){
 openDialog(existing?'Edit personal reward':'A reward to look forward to',`<label>Reward name<input name="name" maxlength="70" required value="${escapeHtml(existing?.name)}" placeholder="A new book" autofocus></label><label>What makes it special?<textarea name="description" rows="3" maxlength="300">${escapeHtml(existing?.description)}</textarea></label><label>Coin price<input name="cost" type="number" min="1" max="10000" required value="${existing?.cost??50}"></label>`,'Save reward',data=>{
  const name=data.get('name').trim();const cost=Number(data.get('cost'));if(!name||!Number.isInteger(cost)||cost<1||cost>10000)return false;
  const value={name,description:data.get('description').trim(),cost};if(existing)Object.assign(existing,value);else state.rewards.personal.push({id:id(),...value});return true;
 });
}
function openMemory(id){
 const m=rewards.memoryCatalog.find(m=>m.id===id);const record=state.rewards.memories[id];if(!m||!record)return;
 openDialog(m.name,`<div class="memory-cover">${rewardArt(id)}</div><p class="small muted">${m.description} · Collected ${escapeHtml(new Date(record.at).toLocaleDateString())}</p><div id="memory-reflection" data-memory="${id}">${record.reflection?`<span class="eyebrow">Jin · local AI</span><p>${escapeHtml(record.reflection)}</p>`:'<p class="muted small">A reflection from Jin can be written here using your local model.</p>'}</div><button type="button" data-reward-action="reflect" data-reward-id="${id}" ${memoryRequests.has(id)?'disabled':''}>${memoryRequests.has(id)?'Jin is reflecting…':'Ask Jin to reflect'}</button><p id="memory-status" class="small muted" role="status">${state.settings.aiModel?'Local AI · '+escapeHtml(state.settings.aiModel):'Choose an Ollama model in Camp settings to ask Jin for a reflection.'}</p>`,'',null);
}
async function reflectOnMemory(id,button){
 const record=state.rewards.memories[id];const memory=rewards.memoryCatalog.find(m=>m.id===id);const model=state.settings.aiModel;if(!record||!memory||memoryRequests.has(id))return;
 const status=()=>document.querySelector('#memory-status');if(!model){if(status())status().textContent='Choose a local model in Camp settings first.';return}
 const generation=dataGeneration;const at=record.at;const requestToken=Symbol(id);memoryRequests.set(id,requestToken);button.disabled=true;button.textContent='Jin is reflecting…';
 try{
  const context='Verified Wayfarer milestone: '+memory.name+'. Requirement: '+memory.description+' Achieved: '+new Date(at).toLocaleDateString()+'. Current saved totals: '+JSON.stringify(rewards.stats(state))+'. Current XP: '+xpTotal(state)+'.';
  const result=await window.wayfarerAI.chat({model,context,history:[{speaker:'you',text:'Write a calm note of two sentences from mentor Jin addressed directly to the player as you and your. The player completed this milestone. Never describe their achievements as your own. Mention only the provided saved facts. Avoid orders, invented events, or claiming to have witnessed their actions.'}]});
  if(generation!==dataGeneration||restoringBackup||state.rewards.memories[id]?.at!==at)return;
  if(!result.text){if(status())status().textContent=result.error||'The local model returned no reflection. Try again.';return}
  record.reflection=result.text;record.model=model;save();const target=document.querySelector('#memory-reflection[data-memory="'+id+'"]');if(target){target.innerHTML='<span class="eyebrow">Jin · local AI</span><p>'+escapeHtml(result.text)+'</p>';if(status())status().textContent='Reflection saved with this memory.'}else notify('A reflection was added to '+memory.name+'.');
 }catch{if(generation===dataGeneration&&status())status().textContent='The local model could not be reached. Your memory is still saved.'}
 finally{if(memoryRequests.get(id)===requestToken)memoryRequests.delete(id);if(generation===dataGeneration&&button.isConnected){button.disabled=false;button.textContent='Ask Jin to reflect'}}
}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-reward-action]');if(!button||restoringBackup)return;const action=button.dataset.rewardAction;const key=button.dataset.rewardId;const r=state.rewards;
 if(action==='visit'){page='rewards';rewardTab=key??'camp';render();return}
 if(action==='tab'){if(!Object.hasOwn(rewardTabs,key))return;rewardTab=key;render();document.querySelector('[data-reward-action="tab"][data-reward-id="'+key+'"]').focus();return}
 if(action==='buy'){const result=rewards.buy(state,key);if(result.error)return notify(result.error);save();render();notify(result.item.name+' unlocked.');return}
 if(action==='place'){if(!r.owned.includes(key)||!rewards.catalog.some(i=>i.id===key&&i.group==='camp'))return;r.placed=r.placed.includes(key)?r.placed.filter(i=>i!==key):[...r.placed,key];save();render();return}
 if(action==='sound'){if(!r.owned.includes(key)||!rewards.catalog.some(i=>i.id===key&&i.group==='sound'))return;state.settings.focusSound=key;save();render();notify(state.timer?.mode==='focus'?'Soundscape selected.':'Soundscape selected for your next focus session.');return}
 if(action==='equip'){if(!rewards.equip(state,button.dataset.rewardSlot,key))return;save();render();return}
 if(action==='memory')return openMemory(key);
 if(action==='reflect')return reflectOnMemory(key,button);
 if(action==='personal-add')return editPersonalReward();
 if(action==='personal-edit')return editPersonalReward(r.personal.find(p=>p.id===key));
 if(action==='personal-remove'){const item=r.personal.find(p=>p.id===key);if(!item)return;return openDialog('Remove this reward?',`<p>Remove <strong>${escapeHtml(item.name)}</strong> from your reward shop? Existing redemptions stay in your celebration history.</p>`,'Remove reward',()=>{r.personal=r.personal.filter(p=>p.id!==key);return true})}
 if(action==='redeem'){const item=r.personal.find(p=>p.id===key);if(!item)return;return openDialog('A small celebration',`<p>Spend <strong>${item.cost} coins</strong> to redeem <strong>${escapeHtml(item.name)}</strong>?</p><p class="muted small">${escapeHtml(item.description)} You arrange this reward yourself. It will be recorded as ready to enjoy.</p>`,'Redeem reward',()=>{const result=rewards.redeem(state,key);if(result.error){notify(result.error);return false}return true})}
 if(action==='enjoy'){const entry=r.redemptions.find(t=>t.id===key);if(entry&&!entry.enjoyed){entry.enjoyed=Date.now();save();render()}return}
 if(action==='goals'){const week=rewards.weekOf(dateKey(Date.now()));const goal=r.goals[week]??{quests:5,focus:120,habits:7};return openDialog('Your weekly goals',`<p class="small muted">Week of ${week}. Set totals that fit your week; earned seals remain in your collection.</p>${[['quests','Quests completed',1000],['focus','Focus minutes',10080],['habits','Habit check-ins',1000]].map(([k,label,max])=>`<label>${label}<input type="number" name="${k}" min="1" max="${max}" value="${goal[k]}" required></label>`).join('')}`,'Save goals',data=>{const next=Object.fromEntries(['quests','focus','habits'].map(k=>[k,Number(data.get(k))]));if(Object.values(next).some(n=>!Number.isInteger(n)||n<1))return false;r.goals[week]=next;return true})}
});





