const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {createStore}=require('../src/desktop/storage/store');const {initialState,start,MINUTE}=require('../src/domain/game');
function withStore(fn){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wayfarer-backup-test-'));try{fn(dir)}finally{for(const name of fs.readdirSync(dir)){const file=path.join(dir,name);if(fs.statSync(file).isDirectory()){for(const child of fs.readdirSync(file))fs.unlinkSync(path.join(file,child));fs.rmdirSync(file)}else fs.unlinkSync(file)}fs.rmdirSync(dir)}}
const sample=()=>{const state=initialState();state.quests=[{id:'a',title:'A sample quest',area:'Mind',target:25,focus:0,completed:null}];return state};
test('daily and manual recovery points retain bounded history and preview without changing the camp',()=>withStore(dir=>{
 let now=+new Date('2026-11-01T12:00:00');const store=createStore(dir,{now:()=>now});const state=sample();store.save(state);store.save(state);assert.equal(store.listSnapshots().length,1);
 for(let i=0;i<35;i++){now+=86400000;state.journal['day-'+i]='Entry '+i;store.save(state)}
 assert.equal(store.listSnapshots().filter(b=>b.reason==='daily').length,30);
 for(let i=0;i<13;i++){now++;store.snapshot()}assert.equal(store.listSnapshots().filter(b=>b.reason==='manual').length,10);
 const before=fs.readFileSync(store.primary,'utf8');const preview=store.previewSnapshot(store.listSnapshots()[0].id);assert.equal(preview.summary.quests,1);assert.equal(fs.readFileSync(store.primary,'utf8'),before);
 assert.throws(()=>store.previewSnapshot('../progress.json'));assert.equal(fs.readFileSync(store.primary,'utf8'),before);
}));
test('export and restore stop stale timers, preserve current camp first, and reject damaged imports',()=>withStore(dir=>{
 let now=+new Date('2026-11-09T12:00:00');const store=createStore(dir,{now:()=>now});const state=sample();start(state,state.quests[0],'focus',now);now+=MINUTE;store.save(state);
 const file=path.join(dir,'export.json');store.exportFile(file);const preview=store.previewFile(file);assert.equal(preview.state.timer,null);assert.equal(preview.state.quests[0].focus,MINUTE);
 const changed=sample();changed.journal['2026-11-09']='Preserve this current entry';store.save(changed);store.restore(preview.state);assert.equal(store.load().state.timer,null);
 const safety=store.listSnapshots().find(b=>b.reason==='before-restore');assert.ok(safety);assert.equal(store.previewSnapshot(safety.id).state.journal['2026-11-09'],'Preserve this current entry');
 const bad=sample();bad.days={'2026-11-09':{quests:['missing'],due:now}};fs.writeFileSync(file,JSON.stringify({version:1,state:bad}));assert.throws(()=>store.previewFile(file));assert.equal(store.load().state.quests[0].focus,MINUTE);
 store.reset(initialState());assert.equal(store.listSnapshots().length,0);
}));
test('interrupted restore resumes from its marker and corrupted primary recovers from previous save',()=>withStore(dir=>{
 const store=createStore(dir);const old=sample();store.save(old);const restored=sample();restored.journal['2026-11-09']='Recovered';
 const rename=fs.renameSync;fs.renameSync=(from,to)=>{if(to===path.join(dir,'progress.backup.json'))throw Error('Locked backup');return rename(from,to)};
 try{assert.throws(()=>store.restore(restored),error=>error.restoreCommitted===true)}finally{fs.renameSync=rename}
 assert.equal(store.load().state.journal['2026-11-09'],'Recovered');assert.equal(fs.existsSync(path.join(dir,'restore.pending.json')),false);
 fs.writeFileSync(store.primary,'{broken');const recovered=store.load();assert.equal(recovered.recovered,true);assert.equal(recovered.state.journal['2026-11-09'],'Recovered');
}));

test('clear also removes temporary data left by an uncommitted restore',()=>withStore(dir=>{
 const store=createStore(dir);store.save(sample());const next=sample();next.journal['2026-11-09']='Private temporary restore data';
 const rename=fs.renameSync;fs.renameSync=(from,to)=>{if(to===path.join(dir,'restore.pending.json'))throw Error('Interrupted marker rename');return rename(from,to)};
 try{assert.throws(()=>store.restore(next))}finally{fs.renameSync=rename}
 assert.ok(fs.existsSync(path.join(dir,'restore.pending.json.tmp')));store.reset(initialState());
 assert.equal(fs.existsSync(path.join(dir,'restore.pending.json.tmp')),false);assert.equal(store.listSnapshots().length,0);
}));
