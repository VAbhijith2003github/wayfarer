'use strict';
let campEditing=false,campSelected=null,campUndo=null,campDrag=null,campScaleBefore=null;
let wardrobeDraft=null,wardrobeSlot='armor',lastRewardPurchase=null,studioArtSerial=0;
let rewardAudioPreviewUntil=0,rewardAudioPreviewTimer=null;
const rewardPreviewAudio=new FocusAudio();
const campMoods={mist:{name:'Morning mist',sky:'#e4ece9',ground:'#d8e2da',mountain:'#7e9890',ink:'#3f5550',sun:'#d1b98d'},dawn:{name:'Warm dawn',sky:'#f3e7d9',ground:'#e6dbc8',mountain:'#a58f7e',ink:'#67594b',sun:'#d9ab78'},night:{name:'Blue hour',sky:'#1b2d35',ground:'#34494b',mountain:'#7b9393',ink:'#dae2d7',sun:'#dfd7ad'}};
function stopRewardAudioPreview(resume=true){
 clearTimeout(rewardAudioPreviewTimer);rewardAudioPreviewTimer=null;rewardAudioPreviewUntil=0;rewardPreviewAudio.stop();
 const button=document.querySelector('[data-studio="listen"]');if(button)button.textContent='Listen to an 8-second preview';
 const status=document.querySelector('#sound-preview-status');if(status)status.textContent='Preview stopped.';
 if(resume&&!restoringBackup)syncFocusAudio();
}
function previewRewardSound(id){
 if(!rewards.catalog.some(i=>i.id===id&&i.group==='sound'))return;
 if(rewardAudioPreviewUntil>Date.now()&&rewardPreviewAudio.mode===id){stopRewardAudioPreview();return}
 stopRewardAudioPreview(false);rewardAudioPreviewUntil=Date.now()+8000;focusAudio.stop();rewardPreviewAudio.sync(id,state.settings.focusVolume??.3,true);
 const button=document.querySelector('[data-studio="listen"]');if(button)button.textContent='Stop preview';
 const status=document.querySelector('#sound-preview-status');if(status)status.textContent='Playing an 8-second preview. Your focus timer keeps running.';
 rewardAudioPreviewTimer=setTimeout(()=>stopRewardAudioPreview(),8000);
}
function characterStudioArt(equipped){
 const armor=rewards.tiers.find(t=>t.id===equipped.armor)??rewards.tiers[0];const sword=rewards.tiers.find(t=>t.id===equipped.sword)??rewards.tiers[0];
 const cloth=rewards.dyes.find(d=>d.id===equipped.dye)?.color??armor.color;const uid='studio-avatar-'+(++studioArtSerial);
 const shoulders={traveler:'M87 153 108 146 111 174 80 178Zm104 0-22-7-2 28 31 4Z',scout:'M85 149 110 141 112 179 75 184Zm110 0-24-8-3 38 36 5Z',vanguard:'M80 144 110 138 114 185 69 192Zm120 0-30-6-4 47 45 7Z',guardian:'M77 141 111 134 115 190 64 198Zm126 0-34-7-4 56 51 8Z',legend:'M75 137 111 132 118 193 59 201Zm130 0-36-5-7 61 59 8Z'};
 return `<svg viewBox="0 0 280 340" class="reward-character studio-character-art" role="img" aria-label="${armor.name} armor with ${sword.name} sword fittings" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <defs><linearGradient id="${uid}-cloth" x2=".8" y2="1"><stop stop-color="${cloth}"/><stop offset="1" stop-color="#182a2e"/></linearGradient><linearGradient id="${uid}-metal" x2="1" y2="1"><stop stop-color="${armor.color}"/><stop offset="1" stop-color="#273b3c"/></linearGradient></defs>
 <circle cx="140" cy="139" r="112" fill="var(--control)" opacity=".7"/><path d="m27 152 44-50 27 21 46-65 76 101" stroke="var(--moss)" opacity=".14" stroke-width="12"/><ellipse cx="140" cy="315" rx="83" ry="8" fill="var(--ink)" opacity=".09"/>
 <path d="m111 241-11 62 25 4 17-52 13 51 27-4-11-62Z" fill="#293b3f"/><path d="m101 297-9 14 32 1 3-12m28 1 2 11 33-1-13-14" fill="#1d2b30"/>
 <path d="M102 142 80 158 64 235l22 7 21-58-7 89 42 17 41-18-9-88 21 58 22-8-18-77-23-15Z" fill="url(#${uid}-cloth)" stroke="#26373a" stroke-width="1.7"/>
 <path d="m110 149 31 24 31-24-4 90-27 15-29-15Z" fill="#283a3d"/><path d="m118 148 23 16 21-16m-49 93 27-13 29 13M90 198l-10 29m116-28 9 28" stroke="#e4e5d6" opacity=".22"/>
 <path d="${shoulders[armor.id]}" fill="url(#${uid}-metal)" stroke="#26383b" stroke-width="1.5"/>
 ${[0,1,2,3].map(n=>`<path d="m${83-n*2} ${155+n*9} 27-5m61 0 27 5" stroke="${armor.color}" stroke-width="2" opacity=".85"/>`).join('')}
 <path d="M111 171h59v69h-59Z" fill="url(#${uid}-metal)" stroke="#26383b" stroke-width="1.4"/>
 ${[0,1,2,3,4,5].map(n=>`<path d="M113 ${181+n*10}h55" stroke="#dce3ce" stroke-opacity=".43"/><path d="m121 ${177+n*10} 2 4m10-4 2 4m10-4 2 4m10-4 2 4" stroke="#172b2d"/>`).join('')}
 <path d="m109 241-14 31 18 8 27-28 26 28 20-8-16-31Z" fill="url(#${uid}-metal)" stroke="#26383b" stroke-width="1.4"/><path d="m112 251-7 17m22-18-11 19m49-18 11 18" stroke="${armor.color}"/>
 <path d="m84 229-5 14 9 6 9-11m98-9 7 13-8 7-9-11" fill="#b7a18b" stroke="#5f6259"/>
 <path d="m119 113 3 24 18 16 19-16 3-24" fill="#c7b7a0" stroke="#4b5853" stroke-width="1.2"/><path d="M123 127q17 23 35 0l-4 18-14 10-14-10Z" fill="#344447"/><path d="m126 119 10 1m9 0 10-1M139 123l-2 8 6 1" stroke="#344447" stroke-width="1.7"/>
 <path d="M77 105 140 53l66 52-66 18Z" fill="#25383d" stroke="#d7dacc" stroke-opacity=".2"/><path d="M77 105q63-17 129 0l-66 15Z" fill="#3c5051"/><path d="m97 95 43-33 44 33m-33-25 15 23m-41-23-17 23" stroke="#8a9d91" stroke-opacity=".33"/>
 ${armor.rank>=3?`<path d="M127 71q13-23 26 0l-13-8Z" fill="${armor.color}"/>`:''}
 <path d="m83 273 110-94" stroke="#213338" stroke-width="6"/><path d="m90 267 111-96" stroke="${sword.color}" stroke-width="3"/><path d="m186 181 25-22" stroke="${sword.color}" stroke-width="7"/><path d="m186 174 13 14" stroke="${sword.color}" stroke-width="3"/>
 ${sword.rank>=2?`<circle cx="192" cy="181" r="7" stroke="${sword.color}" stroke-width="2"/>`:''}
 <circle cx="141" cy="211" r="12" fill="${sword.color}"/><g transform="translate(131 201) scale(.85)" stroke="#21363a" stroke-width="1.5">${rewardEmblem(equipped.emblem).replace(/<svg[^>]*>/,'').replace('</svg>','')}</g></svg>`;
}
function campSceneMarkup(data,editable=false){
 const r=data.rewards;if(!r)return '';const layout=r.campLayout;const mood=campMoods[layout.mood]??campMoods.mist;
 const item=campSelected&&r.placed.includes(campSelected)?rewards.catalog.find(i=>i.id===campSelected):null;
 const placed=[...r.placed].filter(id=>rewards.catalog.some(i=>i.id===id&&i.group==='camp')).sort((a,b)=>layout.positions[a].y-layout.positions[b].y);
 return `<section class="card camp-studio ${editable&&campEditing?'is-editing':''}"><header class="row between"><div><span class="eyebrow">Your sanctuary</span><h2>${editable?'Arrange a place to return to':'A camp of your own'}</h2></div><div class="actions">${editable?`${campUndo?'<button type="button" data-studio="camp-undo">Undo layout</button>':''}<button type="button" data-studio="camp-edit">${campEditing?'Done arranging':'Arrange camp'}</button>`:'<button type="button" data-reward-action="visit" data-reward-id="camp">Customize camp</button>'}</div></header>
 <svg viewBox="0 0 800 300" class="camp-canvas" role="img" aria-label="${mood.name} camp with ${placed.length} decorations"><defs><linearGradient id="camp-sky-${editable?'edit':'view'}" x2="0" y2="1"><stop stop-color="${mood.sky}"/><stop offset="1" stop-color="${mood.ground}"/></linearGradient></defs>
 <rect width="800" height="300" rx="10" fill="url(#camp-sky-${editable?'edit':'view'})"/><circle cx="637" cy="61" r="25" fill="${mood.sun}" opacity=".8"/>
 ${layout.mood==='night'?[[100,35],[230,62],[390,28],[520,70],[735,36]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.4" fill="#e5e5ce" opacity=".8"/>`).join(''):''}
 <path d="m0 160 130-103 98 74 117-109 173 128 111-67 171 94v123H0Z" fill="${mood.mountain}" opacity=".23"/><path d="m0 198 145-70 144 58 183-99 163 105 165-56v164H0Z" fill="${mood.mountain}" opacity=".2"/>
 <path d="M0 242q190-64 400 0t400-13v71H0Z" fill="${mood.ground}"/><path d="M20 270q200-20 391 0t369-6" fill="none" stroke="${mood.ink}" opacity=".15"/>
 <g transform="translate(387 250)"><ellipse cx="13" cy="29" rx="27" ry="6" fill="${mood.ink}" opacity=".15"/><path class="camp-fire-light" d="M0 20q-10-14 10-31 0 13 12 17 17 14-1 22Z" fill="#d49a65"/><path d="m-7 29 40-9m-38 0 38 9" stroke="${mood.ink}" stroke-width="3"/></g>
 ${placed.map(id=>{const p=layout.positions[id];const selected=editable&&campEditing&&campSelected===id;return `<g data-camp-piece="${id}" transform="translate(${p.x*800} ${p.y*300}) scale(${p.scale*.8})" fill="none" stroke="${mood.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${editable&&campEditing?'tabindex="0" role="button" aria-label="'+escapeHtml(rewards.catalog.find(i=>i.id===id).name)+'; use arrow keys to move"':''}>
 ${selected?'<rect x="-109" y="-128" width="218" height="136" rx="7" fill="none" stroke="#b27939" stroke-dasharray="4 5"/>':''}<rect x="-108" y="-128" width="216" height="136" fill="transparent" stroke="none"/>
 ${id==='lantern'&&layout.mood==='night'?'<ellipse cx="0" cy="-48" rx="52" ry="41" fill="#edc580" stroke="none" opacity=".13"/>':''}<g transform="translate(-100 -120)">${rewardArt(id).replace(/<svg[^>]*>/,'').replace('</svg>','')}</g></g>`}).join('')}</svg>
 ${editable?`<div class="camp-atmosphere"><span class="small muted">Atmosphere</span><div class="studio-segments" role="group" aria-label="Camp atmosphere">${Object.entries(campMoods).map(([id,m])=>`<button type="button" data-studio="mood" data-studio-id="${id}" aria-pressed="${layout.mood===id}">${m.name}</button>`).join('')}</div></div>
 ${campEditing?`<div class="camp-inspector"><div><strong>${item?item.name:'Select a decoration'}</strong><p class="small muted">${item?'Drag it in the scene, or use arrow keys. Shift moves farther.':'Choose a placed item to move or resize it. Unlock decorations from the collection below.'}</p></div>${item?`<label>Size <span id="camp-scale-label">${Math.round(layout.positions[item.id].scale*100)}%</span><input id="camp-size" data-studio-id="${item.id}" type="range" min="65" max="145" step="5" value="${Math.round(layout.positions[item.id].scale*100)}"></label><button type="button" data-studio="hide" data-studio-id="${item.id}">Hide item</button>`:''}<button type="button" data-studio="camp-reset">Reset arrangement</button></div>`:''}`:`<p class="small muted">${placed.length?'Your saved arrangement · '+mood.name:'An open fire and room to grow. Unlock decorations in Rewards.'}</p>`}</section>`;
}
function rewardSummaryMarkup(){
 const r=state.rewards;const w=rewards.wallet(state);const title=rewards.titleCatalog.find(t=>t.id===r.equipped.title)?.name??'Traveler';
 return `<div class="studio-summary"><div class="studio-identity">${rewardCharacter(r.equipped)}<div><span class="eyebrow">Your identity</span><h2>${title}</h2><span class="small muted">${rankOf(xpTotal(state))} · ${xpTotal(state)} XP</span></div></div><div class="studio-wallet"><span class="eyebrow">Available coins</span><strong>${w.balance}</strong><button type="button" data-studio="wallet">Wallet history ↗</button>${w.debt?`<small class="bad">${w.debt} coins of corrected earnings to cover</small>`:''}</div></div>`;
}
function studioShop(group){
 const r=state.rewards;const w=rewards.wallet(state);
 return (group==='camp'?campSceneMarkup(state,true):'<div class="reward-intro"><h2>Find the sound of your focus</h2><p class="muted small">Listen before unlocking. Previews are free and do not pause your focus timer.</p></div>')+
 `<header class="row between studio-collection-heading"><div><span class="eyebrow">${group==='camp'?'Camp collection':'Offline soundscapes'}</span><h3>${group==='camp'?'Objects with a place in your story':'Choose a place to settle in'}</h3></div>${lastRewardPurchase&&r.owned.includes(lastRewardPurchase)?'<button type="button" data-studio="undo-purchase">Undo last purchase</button>':''}</header>
 <div class="reward-shop-grid studio-shop">${rewards.catalog.filter(i=>i.group===group).map(item=>{const owned=r.owned.includes(item.id);return `<article class="card reward-item"><button type="button" class="studio-art-button" data-studio="preview" data-studio-id="${item.id}" aria-label="Preview ${item.name}">${rewardArt(item.id)}</button><div><span class="eyebrow">${owned?(group==='camp'&&r.placed.includes(item.id)?'Placed in camp':'Owned'):'Unlock · '+item.cost+' coins'}</span><h3>${item.name}</h3><p class="small muted">${item.description}</p>${!owned&&w.balance<item.cost?`<p class="small muted">${item.cost-w.balance} more coins needed</p>`:''}</div><button type="button" data-studio="preview" data-studio-id="${item.id}">${owned?'Manage item':group==='sound'?'Listen & preview':'Preview & unlock'}</button></article>`}).join('')}</div>`;
}
function studioWardrobe(){
 const r=state.rewards;if(!wardrobeDraft)wardrobeDraft={...r.equipped};const draft=wardrobeDraft;
 const unavailable=['armor','sword','emblem'].filter(slot=>(rewards.tiers.find(t=>t.id===draft[slot])?.rank??0)>r.bestRank);
 const slots={armor:'Armor',sword:'Sword fittings',emblem:'Profile emblem',dye:'Cloth dye'};
 return `<div class="wardrobe-studio"><article class="card wardrobe-mirror"><span class="eyebrow">Outfit preview</span>${rewardCharacter(draft)}<div class="wardrobe-caption"><h3>${rewards.tiers.find(t=>t.id===draft.armor)?.name??'Traveler'} armor</h3><p class="small muted">${unavailable.length?'This preview includes locked pieces. Reach their ranks to equip them.':'Mix pieces independently. Cloth dyes are included with your wardrobe.'}</p></div><div class="actions"><button type="button" class="primary" data-studio="outfit-apply" ${unavailable.length?'disabled':''}>Apply outfit</button><button type="button" data-studio="outfit-revert">Revert preview</button></div></article>
 <section class="wardrobe-picker"><div class="studio-segments" role="group" aria-label="Outfit category">${Object.entries(slots).map(([id,label])=>`<button type="button" data-studio="slot" data-studio-id="${id}" aria-pressed="${wardrobeSlot===id}">${label}</button>`).join('')}</div><h2>${slots[wardrobeSlot]}</h2><p class="small muted">${wardrobeSlot==='dye'?'Choose a cloth color; armor plates keep their rank finish.':'You can preview every design. Earned pieces remain unlocked after demotion.'}</p>
 <div class="wardrobe-options">${wardrobeSlot==='dye'?rewards.dyes.map(d=>`<button type="button" class="wardrobe-option dye-choice" data-studio="outfit-piece" data-studio-id="${d.id}" aria-pressed="${draft.dye===d.id}"><svg viewBox="0 0 80 40" aria-hidden="true"><path d="m12 7 27 5 29-5-5 26-24 3-23-4Z" fill="${d.color??'#87958b'}"/></svg><strong>${d.name}</strong><small>Included</small></button>`).join(''):rewards.tiers.map(t=>{const unlocked=r.bestRank>=t.rank;const preview={...draft,[wardrobeSlot]:t.id};return `<button type="button" class="wardrobe-option" data-studio="outfit-piece" data-studio-id="${t.id}" aria-pressed="${draft[wardrobeSlot]===t.id}">${wardrobeSlot==='emblem'?rewardEmblem(t.id):rewardCharacter(preview)}<strong>${t.name}</strong><small>${unlocked?'Unlocked':t.rank*100+' XP · '+Math.max(0,t.rank*100-xpTotal(state))+' to go'}</small>${!unlocked?`<progress max="${t.rank*100}" value="${Math.min(xpTotal(state),t.rank*100)}" aria-label="Progress to ${t.name}"></progress>`:''}</button>`}).join('')}</div></section></div>`;
}
function studioTitles(){
 const r=state.rewards;return `<div class="reward-intro"><h2>A name earned in practice</h2><p class="small muted">See exactly what remains. Earned titles stay in your collection and can be displayed beside your profile.</p></div><div class="reward-title-grid">${rewards.titleCatalog.map(t=>{const p=rewards.titleProgress(state,t.id);const owned=r.titles.includes(t.id);return `<article class="card reward-title">${rewardEmblem(t.id==='scholar'?'vanguard':t.id==='ritual'?'guardian':'scout')}<h3>${t.name}</h3><p class="small muted">${t.description}</p><div class="title-progress"><span>${owned?'Earned':Math.min(p.value,p.target)+' / '+p.target+' '+p.label.toLowerCase()}</span><progress max="${p.target}" value="${owned?p.target:Math.min(p.value,p.target)}" aria-label="${t.name} progress"></progress></div><button type="button" data-reward-action="equip" data-reward-slot="title" data-reward-id="${t.id}" ${owned?'':'disabled'}>${r.equipped.title===t.id?'✓ Equipped':owned?'Use title':'Keep progressing'}</button></article>`}).join('')}</div>`;
}
function openRewardPreview(id){
 const item=rewards.catalog.find(i=>i.id===id);if(!item)return;stopRewardAudioPreview();if($('#dialog').open)$('#dialog').close();const r=state.rewards;const owned=r.owned.includes(id);const balance=rewards.wallet(state).balance;const receipt=[...r.spends].reverse().find(t=>!t.refundedAt&&(t.itemId===id||t.id==='shop:'+id));
 openDialog(item.name,`<div class="studio-item-preview">${rewardArt(id)}</div><p class="studio-item-price">${owned?'In your collection':item.cost+' coins to unlock'} <span class="muted small">· You have ${balance}</span></p><p>${item.description}</p>${item.group==='sound'?`<button type="button" data-studio="listen" data-studio-id="${id}">Listen to an 8-second preview</button><p id="sound-preview-status" class="small muted" role="status">Synthesized offline ambience. Your existing sound returns after the preview.</p>`:'<p class="small muted">Place this decoration in your camp, then drag it to a new position and adjust its size.</p>'}
 ${owned?`<div class="actions"><button type="button" data-studio="use-owned" data-studio-id="${id}">${item.group==='sound'?'Use in focus':r.placed.includes(id)?'Select in camp editor':'Place in camp'}</button><button type="button" data-studio="return" data-studio-id="${id}">Return for ${receipt?.cost??item.cost} coins</button></div>`:balance<item.cost?`<p class="small bad">Earn ${item.cost-balance} more coins to unlock this item.</p>`:''}`,owned?'':'Unlock · '+item.cost+' coins',owned?null:()=>{const result=rewards.buy(state,id);if(result.error){notify(result.error);return false}lastRewardPurchase=id;if(item.group==='camp'){campSelected=id;campEditing=true}notify(item.name+' added to your collection.');return true});
 if(!owned&&balance<item.cost)$('#form .primary').disabled=true;
}
function returnReward(id,confirm=true){
 const item=rewards.catalog.find(i=>i.id===id);if(!item)return;const action=()=>{const result=rewards.returnItem(state,id);if(result.error){notify(result.error);return false}if(campSelected===id)campSelected=null;if(lastRewardPurchase===id)lastRewardPurchase=null;notify(item.name+' returned · '+result.amount+' coins credited.');return true};
 if(!confirm){if(action()){save();render()}return}
 stopRewardAudioPreview();if($('#dialog').open)$('#dialog').close();
 const receipt=[...state.rewards.spends].reverse().find(t=>!t.refundedAt&&(t.itemId===id||t.id==='shop:'+id));
 openDialog('Return '+item.name+'?',`<p>Return this item for <strong>${receipt?.cost??0} coins</strong>? It will leave your collection${item.group==='camp'?' and camp':'; if selected, its focus sound will turn off'}.</p><p class="small muted">Your purchase and return remain in Wallet history.</p>`,'Return item',action);
}
function showWalletHistory(){
 const r=state.rewards;const w=rewards.wallet(state);const rows=[...r.spends.map(t=>({...t,amount:-t.cost})),...(r.coinCredits??[])].sort((a,b)=>b.at-a.at);
 openDialog('Your coin wallet',`<table class="restore-comparison"><tbody>${[['Welcome coins',25],['Quest, habit and daily progress',w.earned-25-w.credits-w.refunds],['Test credits',w.credits],['Purchase returns',w.refunds],['Purchases and redemptions',-w.spent],['Available to spend',w.balance]].map(([label,value])=>`<tr><th>${label}</th><td>${value}</td></tr>`).join('')}</tbody></table>${w.debt?`<p class="small muted">${w.debt} coins of corrected earnings remain to cover.</p>`:''}<div class="wallet-transactions">${rows.map(t=>`<div class="wallet-row"><div><strong>${escapeHtml(t.label)}</strong><small class="muted">${escapeHtml(new Date(t.at).toLocaleString())}${t.refundedAt?' · Returned':''}</small></div><span class="${t.amount>0?'gold':'muted'}">${t.amount>0?'+':''}${t.amount}</span></div>`).join('')||'<p class="small muted">Purchases, redemptions and credits will appear here.</p>'}</div>`,'',null);
}
function refreshCampTransform(id){
 const piece=document.querySelector('[data-camp-piece="'+id+'"]');const p=state.rewards.campLayout.positions[id];if(piece&&p)piece.setAttribute('transform',`translate(${p.x*800} ${p.y*300}) scale(${p.scale*.8})`);
}
function finishCampDrag(cancel=false){
 const drag=campDrag;if(!drag)return;campDrag=null;
 if(boardView.hasPointerCapture(drag.pointer))boardView.releasePointerCapture(drag.pointer);
 if(cancel){state.rewards.campLayout=drag.before;if(drag.moved)save();render();return}
 if(drag.moved){campUndo=drag.before;save()}render();
 const piece=document.querySelector('[data-camp-piece="'+campSelected+'"]');piece?.focus({preventScroll:true});
}
boardView.addEventListener('pointerdown',event=>{
 const piece=event.target.closest('[data-camp-piece]');if(!piece||!campEditing||page!=='rewards'||rewardTab!=='camp'||event.button!==0||!event.isPrimary||restoringBackup)return;
 const svg=piece.closest('.camp-canvas');const rect=svg.getBoundingClientRect();campSelected=piece.dataset.campPiece;
 campDrag={pointer:event.pointerId,id:campSelected,rect,start:{...state.rewards.campLayout.positions[campSelected]},x:event.clientX,y:event.clientY,before:structuredClone(state.rewards.campLayout),moved:false};
 boardView.setPointerCapture(event.pointerId);event.preventDefault();
});
boardView.addEventListener('pointermove',event=>{
 const drag=campDrag;if(!drag||drag.pointer!==event.pointerId)return;
 const dx=(event.clientX-drag.x)/drag.rect.width,dy=(event.clientY-drag.y)/drag.rect.height;
 if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4)return;drag.moved=true;
 rewards.setCampPosition(state,drag.id,{x:drag.start.x+dx,y:drag.start.y+dy});refreshCampTransform(drag.id);event.preventDefault();
});
boardView.addEventListener('pointerup',event=>{if(campDrag?.pointer===event.pointerId)finishCampDrag()});
boardView.addEventListener('pointercancel',()=>finishCampDrag(true));
boardView.addEventListener('lostpointercapture',()=>{if(campDrag)finishCampDrag(true)});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){if(campDrag){event.preventDefault();finishCampDrag(true)}return}
 const piece=event.target.closest?.('[data-camp-piece]');if(!piece||!campEditing||page!=='rewards'||rewardTab!=='camp')return;
 const id=piece.dataset.campPiece;
 if(event.key==='Enter'||event.key===' '){event.preventDefault();campSelected=id;render();document.querySelector('[data-camp-piece="'+id+'"]').focus({preventScroll:true});return}
 const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!delta)return;event.preventDefault();campUndo=structuredClone(state.rewards.campLayout);campSelected=id;const p=state.rewards.campLayout.positions[id];const step=event.shiftKey?.04:.01;rewards.setCampPosition(state,id,{x:p.x+delta[0]*step,y:p.y+delta[1]*step});save();render();document.querySelector('[data-camp-piece="'+id+'"]').focus({preventScroll:true});
});
document.addEventListener('input',event=>{
 if(event.target.id!=='camp-size'||restoringBackup)return;campScaleBefore??=structuredClone(state.rewards.campLayout);const id=event.target.dataset.studioId;rewards.setCampPosition(state,id,{scale:Number(event.target.value)/100});refreshCampTransform(id);document.querySelector('#camp-scale-label').textContent=event.target.value+'%';
});
document.addEventListener('change',event=>{if(event.target.id==='camp-size'&&!restoringBackup){campUndo=campScaleBefore;campScaleBefore=null;save();render()}});
document.addEventListener('click',event=>{
 const control=event.target.closest('[data-studio]');if(!control||restoringBackup)return;const action=control.dataset.studio,id=control.dataset.studioId;const r=state.rewards;
 if(action==='preview')return openRewardPreview(id);
 if(action==='listen')return previewRewardSound(id);
 if(action==='return')return returnReward(id);
 if(action==='undo-purchase')return returnReward(lastRewardPurchase,false);
 if(action==='wallet')return showWalletHistory();
 if(action==='use-owned'){
  const item=rewards.catalog.find(i=>i.id===id);if(!item||!r.owned.includes(id))return;
  if(item.group==='camp'){if(!r.placed.includes(id))r.placed.push(id);campEditing=true;campSelected=id;rewardTab='camp'}else state.settings.focusSound=id;
  $('#dialog').close();save();render();return;
 }
 if(action==='camp-edit'){campEditing=!campEditing;if(!campEditing)campSelected=null;render();return}
 if(action==='mood'){if(!Object.hasOwn(campMoods,id))return;campUndo=structuredClone(r.campLayout);r.campLayout.mood=id;save();render();return}
 if(action==='camp-reset'){campUndo=structuredClone(r.campLayout);r.campLayout.positions=rewards.defaultCamp().positions;save();render();return}
 if(action==='camp-undo'){if(!campUndo)return;r.campLayout=campUndo;campUndo=null;save();render();return}
 if(action==='hide'){r.placed=r.placed.filter(key=>key!==id);campSelected=null;save();render();return}
 if(action==='slot'){if(!['armor','sword','emblem','dye'].includes(id))return;wardrobeSlot=id;render();return}
 if(action==='outfit-piece'){
  const allowed=wardrobeSlot==='dye'?rewards.dyes:rewards.tiers;if(!allowed.some(item=>item.id===id))return;wardrobeDraft??={...r.equipped};wardrobeDraft[wardrobeSlot]=id;render();return;
 }
 if(action==='outfit-revert'){wardrobeDraft={...r.equipped};render();return}
 if(action==='outfit-apply'){
  const draft=wardrobeDraft;if(!draft||['armor','sword','emblem'].some(slot=>(rewards.tiers.find(t=>t.id===draft[slot])?.rank??Infinity)>r.bestRank))return;
  for(const slot of ['armor','sword','emblem','dye'])rewards.equip(state,slot,draft[slot]);save();render();notify('Outfit applied to your profile.');
 }
});
document.querySelector('#dialog').addEventListener('close',()=>stopRewardAudioPreview());

