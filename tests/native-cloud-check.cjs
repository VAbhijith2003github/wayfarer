const { app, BrowserWindow, ipcMain, safeStorage } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..'), profile = process.env.WF_PROOF_PROFILE, phase = process.env.WF_PROOF_PHASE;
app.setPath('userData', profile);
app.commandLine.appendSwitch('disable-gpu');
const config = require(path.join(root, 'src/config/firebase-config.json'));
const key = 'sdk-offline-' + path.basename(profile);
const record = { id: require(path.join(root, 'src/domain/workspace-sync')).workspaceKey('project', key), kind: 'project', key, operationId: 'native-proof', data: { value: { id: key, name: 'Offline proof' } } };
const timeout = setTimeout(() => { console.log(JSON.stringify({ failed: true, phase, error: 'Native check timed out.' })); app.exit(1); }, 35000);
app.whenReady().then(async () => {
 const storage = require(path.join(root, 'src/desktop/cloud/cloud-session-store')).createCloudSessionStore(profile, safeStorage, 'sdk-auth.bin');
 const entries = storage.load() || {};
 const safety = require(path.join(root, 'src/desktop/cloud/cloud-safety')).createCloudSafety({directory:path.join(profile,'allowance'),projectId:config.projectId});
 ipcMain.handle('cloud-host', async (_,method,...args) => {
  try {
   let value;
   if(method==='credentials') {
    const [action,key,entry]=args;
    if(action==='available') value=storage.available();
    else if(action==='get') value=entries[key]??null;
    else { if(action==='set')entries[key]=entry;else delete entries[key];storage.save(entries);value=true; }
   } else if(method==='allowance') {const [action,...values]=args;value=safety[action](...values);}
   else value=true;
   return {value};
  }catch(error){return {error:error.message,code:error.code};}
 });
 const page = path.join(profile, 'proof.html');
 const bundle = pathToFileURL(path.join(root,'dist/renderer/generated/cloud.js')).href;
 fs.writeFileSync(page, `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; connect-src https://*.googleapis.com"><script defer src="${bundle}"></script>`);
 const window = new BrowserWindow({ show:false, webPreferences:{preload:path.join(root,'dist/preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false,additionalArguments:['--wayfarer-cloud-test']} });
 if(phase==='restore') window.webContents.session.enableNetworkEmulation({offline:true});
 window.webContents.on('console-message',event=>{const message=event.message||'';if(/firestore|indexeddb|persistence/i.test(message)) console.log(JSON.stringify({sdk_log:message.slice(0,350)}))});
 await window.loadFile(page);
 const execute = expression => window.webContents.executeJavaScript(expression);
 if(phase==='seed') {
  await execute(`window.wayfarerCloudAccount.signIn(${JSON.stringify(process.env.WF_PROOF_EMAIL)},${JSON.stringify(process.env.WF_PROOF_PASSWORD)})`);
  await execute(`window.events=[]; window.wayfarerCloudAccount.onChange(event=>window.events.push(event)); window.wayfarerCloudAccount.watch()`);
  await execute(`new Promise((resolve,reject)=>{const start=Date.now();const check=()=>{if(events.some(e=>e.kind==='error'))reject(Error('Listener failed'));else if(events.some(e=>e.kind==='workspace'&&!e.fromCache)&&events.some(e=>e.kind==='timer'&&!e.fromCache))resolve(true);else if(Date.now()-start>15000)reject(Error('Server snapshots missing'));else setTimeout(check,50)};check()})`);
  await execute('window.wayfarerCloudAccount.unwatch()');
  window.webContents.session.enableNetworkEmulation({offline:true});
  const queued = await execute(`window.wayfarerCloudAccount.uploadWorkspace([${JSON.stringify(record)}])`);
  console.log(JSON.stringify({databases:await execute('indexedDB.databases().then(values=>values.map(value=>value.name))')}));
  console.log(JSON.stringify({phase,queued:queued.queued,encrypted_auth:fs.existsSync(path.join(profile,'sdk-auth.bin')),password_stored:JSON.stringify(entries).includes(process.env.WF_PROOF_PASSWORD)}));
 } else {
  const status=await execute('window.wayfarerCloudAccount.status()');
  if(status.user?.uid!==config.allowedUid)throw Error('Remembered account missing');
  await execute(`window.events=[];window.wayfarerCloudAccount.onChange(event=>window.events.push(event));window.wayfarerCloudAccount.watch({cacheOnly:true})`);
  const result=await execute(`new Promise((resolve,reject)=>{const start=Date.now();const check=()=>{const event=events.find(e=>e.kind==='workspace'&&e.records.some(r=>r.key===${JSON.stringify(key)}));if(event)resolve({cached:event.fromCache,pending:event.pending,project:event.records.find(r=>r.key===${JSON.stringify(key)}).data.value.name});else if(Date.now()-start>12000)reject(Error('Persisted pending write missing: '+JSON.stringify(events.map(e=>({kind:e.kind,fromCache:e.fromCache,pending:e.pending,error:e.error,keys:e.records?.map(r=>r.key)})))));else setTimeout(check,50)};check()})`);
  console.log(JSON.stringify({phase,remembered:true,...result}));
 }
 await execute('window.wayfarerCloudAccount.unwatch()');
 window.destroy();clearTimeout(timeout);app.quit();
}).catch(error=>{clearTimeout(timeout);console.log(JSON.stringify({failed:true,phase,error:error.message}));app.exit(1)});
