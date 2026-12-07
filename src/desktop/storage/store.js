const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {pause,xpTotal,dateKey,migrateAreas}=require('../../domain/game');
const rewardRules=require('../../domain/rewards');
const VERSION=1;
const valid=state=>state&&Array.isArray(state.quests)&&(state.areas===undefined||Array.isArray(state.areas))&&Array.isArray(state.projects)&&Array.isArray(state.sessions)&&Array.isArray(state.ledger)&&state.journal&&state.days&&state.settings;
function readSave(file){
 if(fs.statSync(file).size>50*1024*1024)throw Error('This backup is too large to open.');
 const saved=JSON.parse(fs.readFileSync(file,'utf8'));
 if(saved.version!==VERSION||!valid(saved.state))throw Error('Unsupported or damaged save file.');
 migrateAreas(saved.state);
 return saved;
}
function resumable(saved){
 const state=structuredClone(saved.state);
 if(state.timer&&!state.timer.shared){
  if(state.timer.started!==null&&Number.isFinite(saved.savedAt)&&state.quests.some(q=>q.id===state.timer.quest))pause(state,saved.savedAt);
  state.timer=null;
 }
 return state;
}
function summary(saved){
 const state=saved.state;
 return {savedAt:saved.savedAt??null,coins:rewardRules.wallet(state).balance,unlocks:state.rewards?.owned.length??0,quests:state.quests.filter(q=>!q.deletedAt&&!q.recurrenceHidden).length,
  completed:state.quests.filter(q=>!q.deletedAt&&q.completed).length,
  journals:new Set([...Object.keys(state.journal),...Object.keys(state.journalBlocks??{}),...Object.keys(state.journalTitles??{})]).size,
  sessions:state.sessions.length,habits:Object.values(state.habitMonths??{}).reduce((n,rows)=>n+rows.length,0),xp:xpTotal(state)};
}
function safeRestoreState(state){
 const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
 const number=value=>typeof value==='number'&&Number.isFinite(value);
 const text=value=>typeof value==='string';
 if(!valid(state)||!object(state.settings)||!object(state.days)||!object(state.journal)||
  !number(state.settings.focus)||state.settings.focus<1||state.settings.focus>120||!number(state.settings.rest)||state.settings.rest<1||state.settings.rest>60||
  !/^([01]\d|2[0-3]):[0-5]\d$/.test(state.settings.cutoff))return false;
 if(!state.quests.every(q=>object(q)&&text(q.id)&&text(q.title)&&number(q.target)&&q.target>0&&number(q.focus)&&q.focus>=0)||
  !state.projects.every(p=>object(p)&&text(p.id)&&text(p.name))||
  !state.sessions.every(s=>object(s)&&number(s.start)&&number(s.duration)&&s.duration>=0&&['focus','rest'].includes(s.mode))||
  !state.ledger.every(l=>object(l)&&number(l.at)&&number(l.amount)&&text(l.label))||!Object.values(state.journal).every(text))return false;
 const ids=new Set(state.quests.map(q=>q.id));if(ids.size!==state.quests.length)return false;
 if(!Object.values(state.days).every(d=>object(d)&&number(d.due)&&Array.isArray(d.quests)&&d.quests.every(id=>ids.has(id))))return false;
 if(state.recurringQuests&&(!Array.isArray(state.recurringQuests)||!state.recurringQuests.every(r=>object(r)&&text(r.id)&&text(r.title)&&number(r.target)&&['daily','weekdays','weekly','custom'].includes(r.cadence)&&/^\d{4}-\d{2}-\d{2}$/.test(r.startDate)&&(!r.weekdays||Array.isArray(r.weekdays)&&r.weekdays.every(day=>Number.isInteger(day)&&day>=0&&day<7)))))return false;
 if(state.journalBlocks&&(!object(state.journalBlocks)||!Object.values(state.journalBlocks).every(rows=>Array.isArray(rows)&&rows.every(b=>object(b)&&text(b.id)&&text(b.text)&&text(b.type)))))return false;
 if(state.habitMonths&&(!object(state.habitMonths)||!Object.values(state.habitMonths).every(rows=>Array.isArray(rows)&&rows.every(h=>object(h)&&text(h.id)&&text(h.name)&&(!h.checked||object(h.checked))))))return false;
 if(!rewardRules.valid(state.rewards))return false;
 if(state.conversation&&(!Array.isArray(state.conversation)||!state.conversation.every(c=>object(c)&&text(c.text)&&['you','jin'].includes(c.speaker))))return false;
 return true;
}
function createStore(directory,options={}){
 const now=options.now??Date.now;
 const primary=path.join(directory,'progress.json'),backup=path.join(directory,'progress.backup.json');
 const snapshots=path.join(directory,'Backups');
 const pendingReset=path.join(directory,'reset.pending.json'),pendingRestore=path.join(directory,'restore.pending.json');
 const namePattern=/^(daily|manual|before-restore)_\d{4}-\d{2}-\d{2}_\d+_[a-f0-9-]+\.json$/;
 const archiveFiles=()=>fs.existsSync(snapshots)?fs.readdirSync(snapshots).filter(name=>namePattern.test(name)):[];
 function atomic(file,contents){fs.writeFileSync(file+'.tmp',contents,{flush:true});fs.renameSync(file+'.tmp',file)}
 function finishReplacement(marker,clearArchives){
  const saved=readSave(marker);const contents=JSON.stringify(saved);
  for(const target of [primary,backup])atomic(target,contents);
  if(clearArchives&&fs.existsSync(snapshots)){
   for(const name of fs.readdirSync(snapshots)){if(namePattern.test(name)||namePattern.test(name.replace(/\.tmp$/,'')))fs.unlinkSync(path.join(snapshots,name))}
   if(!fs.readdirSync(snapshots).length)fs.rmdirSync(snapshots);
  }
  if(clearArchives)for(const file of [pendingRestore,pendingRestore+'.tmp'])if(fs.existsSync(file))fs.unlinkSync(file);
  fs.unlinkSync(marker);return saved.state;
 }
 function archive(saved,reason){
  fs.mkdirSync(snapshots,{recursive:true});const stamp=now();
  const name=reason+'_'+dateKey(stamp)+'_'+stamp+'_'+crypto.randomUUID()+'.json';
  atomic(path.join(snapshots,name),JSON.stringify({...saved,state:resumable(saved),reason}));
  const files=archiveFiles().sort((a,b)=>Number(b.split('_')[2])-Number(a.split('_')[2])||b.localeCompare(a));
  for(const kind of ['daily','manual','before-restore']){
   const matching=files.filter(file=>file.startsWith(kind+'_'));
   for(const old of matching.slice(kind==='daily'?30:10))fs.unlinkSync(path.join(snapshots,old));
  }return name;
 }
 const store={primary,
  load(){
   if(fs.existsSync(pendingReset))return {state:finishReplacement(pendingReset,true)};
   if(fs.existsSync(pendingRestore))return {state:finishReplacement(pendingRestore,false)};
   let primaryError;
   try{return {...readSave(primary)}}catch(error){primaryError=error}
   try{return {...readSave(backup),recovered:true}}catch(error){
    if(primaryError.code==='ENOENT'&&error.code==='ENOENT')return {state:null};
    throw primaryError.code==='ENOENT'?error:primaryError;
   }
  },
  reset(state){
   if(!valid(state))throw Error('Invalid reset data.');migrateAreas(state);fs.mkdirSync(directory,{recursive:true});
   atomic(pendingReset,JSON.stringify({version:VERSION,savedAt:now(),state}));
   try{return finishReplacement(pendingReset,true)}catch(error){error.resetCommitted=true;throw error}
  },
  save(state){
   if(!valid(state))throw Error('Invalid progress data.');migrateAreas(state);const previous=this.load();
   fs.mkdirSync(directory,{recursive:true});
   const dailyPrefix='daily_'+dateKey(now())+'_';
   if(!archiveFiles().some(file=>file.startsWith(dailyPrefix)))archive(previous.state?previous:{version:VERSION,savedAt:now(),state},'daily');
   if(previous.state&&!previous.recovered)atomic(backup,JSON.stringify({version:VERSION,savedAt:previous.savedAt,state:previous.state}));
   atomic(primary,JSON.stringify({version:VERSION,savedAt:now(),state}));
  },
  listSnapshots(){
   return archiveFiles().map(id=>{try{return {id,...summary(readSave(path.join(snapshots,id))),reason:id.split('_')[0]}}catch{return null}}).filter(Boolean)
    .sort((a,b)=>Number(b.id.split('_')[2])-Number(a.id.split('_')[2]));
  },
  snapshot(){const saved=this.load();if(!saved.state)throw Error('There is no progress to back up yet.');return archive(saved,'manual')},
  previewSnapshot(id){if(typeof id!=='string'||!namePattern.test(id)||path.dirname(path.resolve(snapshots,id))!==path.resolve(snapshots))throw Error('Invalid backup selection.');return this.previewFile(path.join(snapshots,id))},
  previewFile(file){
   const saved=readSave(file);const state=resumable(saved);
   if(!safeRestoreState(state))throw Error('This backup contains invalid progress data.');
   return {state,summary:summary(saved),name:path.basename(file)};
  },
  exportFile(file){
   const resolved=path.resolve(file);const normalize=value=>process.platform==='win32'?path.resolve(value).toLowerCase():path.resolve(value);
   if([primary,backup,pendingReset,pendingRestore].some(value=>normalize(value)===normalize(resolved))||normalize(path.dirname(resolved))===normalize(snapshots))throw Error('Choose a location outside the active save files.');
   const saved=this.load();if(!saved.state)throw Error('There is no progress to export.');
   atomic(resolved,JSON.stringify({version:VERSION,savedAt:saved.savedAt??now(),state:resumable(saved)},null,2));
  },
  restore(state){
   if(!valid(state))throw Error('Invalid restore data.');migrateAreas(state);const previous=this.load();
   if(previous.state)archive(previous,'before-restore');
   atomic(pendingRestore,JSON.stringify({version:VERSION,savedAt:now(),state:{...state,timer:null}}));
   try{return finishReplacement(pendingRestore,false)}catch(error){error.restoreCommitted=true;throw error}
  }
 };return store;
}
module.exports={createStore};






