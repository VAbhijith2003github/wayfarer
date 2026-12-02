const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), Module = require('module');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="test-root"></div></body></html>', { url:'http://localhost', pretendToBeVisual:true });
Object.defineProperty(dom.window,'innerWidth',{value:390,writable:true});Object.defineProperty(dom.window,'innerHeight',{value:844,writable:true});
global.window=dom.window; global.document=dom.window.document;
Object.defineProperty(global,'navigator',{configurable:true,value:dom.window.navigator});
global.HTMLElement=dom.window.HTMLElement;global.ShadowRoot=dom.window.ShadowRoot;global.Node=dom.window.Node;global.Element=dom.window.Element; global.IS_REACT_ACT_ENVIRONMENT=true;
global.requestAnimationFrame=fn=>setTimeout(fn,0);global.cancelAnimationFrame=clearTimeout;
global.ResizeObserver=window.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
document.fonts={ready:Promise.resolve()};
window.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
Object.defineProperty(window.HTMLElement.prototype,'innerText',{get(){return this.textContent;},set(value){this.textContent=value;}});
const React=require('react'), {act}=React, {createRoot}=require('react-dom/client');
const rn=require('react-native-web');
const originalLoad=Module._load, originalJS=Module._extensions['.js'];
let nativeProps;
const recovery = new Map();
const Picker=({children,selectedValue,onValueChange,accessibilityLabel})=>React.createElement('select',{'aria-label':accessibilityLabel,value:selectedValue,onChange:e=>onValueChange(e.target.value)},children);
Picker.Item=({label,value})=>React.createElement('option',{value},label);
Module._load=function(request,parent,...rest){
  if(request==='@react-native-async-storage/async-storage')return {getItem:async key=>recovery.get(key)??null,setItem:async(key,value)=>recovery.set(key,value),removeItem:async key=>recovery.delete(key)};
  if(request==='react-native')return rn;
  if(request==='react-native-safe-area-context')return {SafeAreaView:rn.View};
  if(request==='@expo/vector-icons/Ionicons')return ()=>null;
  if(request==='react-native-svg')return {SvgXml:()=>null};
  if(request==='expo-linear-gradient')return {LinearGradient:rn.View};
  if(request==='expo-keep-awake')return {useKeepAwake(){}};
  if(request==='@react-native-community/slider')return ()=>null;
  if(request==='@react-native-community/datetimepicker')return ()=>null;
  if(request==='@react-native-picker/picker')return {Picker};
  if(request==='react-native-webview')return {WebView:React.forwardRef((props,ref)=>{nativeProps=props;React.useImperativeHandle(ref,()=>({injectJavaScript(){}}));return React.createElement('div');})};
  if(request.endsWith('/RichTextEditor'))request=path.resolve(path.dirname(parent.filename),request+'.web.js');
  return originalLoad.call(this,request,parent,...rest);
};
Module._extensions['.js']=function(module,filename){
  if(!filename.startsWith(path.join(__dirname,'src')+path.sep))return originalJS(module,filename);
  const code=require('@babel/core').transformSync(fs.readFileSync(filename,'utf8'),{filename,babelrc:false,configFile:false,plugins:['@babel/plugin-transform-react-jsx','@babel/plugin-transform-modules-commonjs']}).code;
  module._compile(code,filename);
};
const {initialState}=require('./domain/game');
const {JournalScreen}=require('./src/screens/JournalScreen');
const {TaskDetailsScreen}=require('./src/screens/TaskDetailsScreen');
const {HabitsScreen}=require('./src/screens/HabitsScreen');
const {FocusTimerCard}=require('./src/components/FocusTimerCard');
const {PledgeRing}=require('./src/components/PledgeRing');
const {TodayScreen}=require('./src/screens/TodayScreen');
const {ScreenFooterContext}=require('./src/components/ScreenFooter');
const {ScreenBackContext}=require('./src/navigation/ScreenBack');
const {RichTextEditor:NativeEditor}=require('./src/components/RichTextEditor.native');
const today='2026-12-02';
const find=(label)=>[...document.querySelectorAll('button,[role="button"]')].find(e=>(e.getAttribute('aria-label')||e.textContent).toLowerCase()===label.toLowerCase());
async function click(label){const node=find(label);assert.ok(node,'Missing '+label);await act(async()=>{node.click();});}
async function mount(seed,screen='journal',failSave=false,keepRecovery=false){
  if(!keepRecovery)recovery.clear();
  const host=document.getElementById('test-root'),root=createRoot(host);let current=structuredClone(seed),writes=0;const backHandlers=[];const registerBack=handler=>{backHandlers.push(handler);return()=>{backHandlers.splice(backHandlers.indexOf(handler),1);};};
  function Harness(){const [data,setData]=React.useState(current),[footer,setFooter]=React.useState(null);
    const update=change=>{current=structuredClone(current);change(current,Date.now());writes++;setData(current);return failSave?Promise.reject(Error('Test save failure')):Promise.resolve();};
    return React.createElement(ScreenBackContext.Provider,{value:registerBack},React.createElement(ScreenFooterContext.Provider,{value:setFooter},footer?.header?.(),screen==='today'?React.createElement(TodayScreen,{data,now:+new Date(today+'T12:00:00'),update,onTab(){},onNew(){},onFocus(){},sharedTimer:{act:async()=>{}}}):screen==='habits'?React.createElement(HabitsScreen,{data,today,update}):screen==='journal'?React.createElement(JournalScreen,{data,today,update,workspace:{error:''}}):React.createElement(TaskDetailsScreen,{task:data.quests[0],data,update,onClose(){},onEdit(){},onFocus(){}}),footer?.content?.()));
  }
  await act(async()=>root.render(React.createElement(Harness)));
  return {state:()=>current,writes:()=>writes,back:async()=>act(async()=>backHandlers.at(-1)?.()),close:async()=>act(async()=>root.unmount())};
}
test.after(()=>{Module._load=originalLoad;Module._extensions['.js']=originalJS;dom.window.close();});

test('journal entry uses one toolbar, saves external formatting, and leaves unopened snapshots unchanged',async()=>{
  const state=initialState();state.journalBlocks={[today]:[{id:'text',type:'text',text:'Sample entry',html:'<p>Sample entry</p>'},{id:'snapshot',type:'snapshot',text:'Captured summary',snapshot:{date:today,focus:'10 min',completed:1,habits:'1 / 2',taskList:[],projects:[]}}]};
  const before=JSON.stringify(state.journalBlocks[today][1]);const app=await mount(state);
  try{
    await click('Open page');assert.equal(app.writes(),0);assert.ok(find('Back to journal calendar'));assert.ok(find('Add journal block'));assert.equal(find('bold'),undefined);
    assert.equal(document.body.textContent.includes('Captured summary'),false);
    const editor=document.querySelector('[aria-label="Journal text"]');assert.equal(editor.style.fontSize,'14px');
    await act(async()=>editor.focus());for(const command of ['bold','italic','underline','strikeThrough','insertUnorderedList','insertOrderedList'])assert.equal(document.querySelectorAll('[aria-label="'+command+'"]').length,1);
    document.execCommand=command=>{assert.equal(command,'bold');editor.innerHTML='<p><strong>Sample entry</strong></p>';return true;};
    await click('bold');assert.equal(app.writes(),0);await click('Save journal');assert.match(app.state().journalBlocks[today][0].html,/<strong>Sample entry/);
    assert.equal(app.state().journal[today],'Sample entry\nCaptured summary');assert.equal(JSON.stringify(app.state().journalBlocks[today][1]),before);
    await click('Toggle day snapshot');assert.ok(document.body.textContent.includes('Captured summary'));
    await click('Entry tools');await click('Manage blocks');await click('Actions for text block 1');assert.ok(find('Move down'));await click('Move down');await click('Close');await click('Save journal');assert.equal(app.state().journal[today],'Captured summary\nSample entry');await click('Back to journal calendar');assert.ok(find('Open page'));assert.equal(JSON.stringify(app.state().journalBlocks[today][0]),before);
  }finally{await app.close();}
});
test('legacy and empty journal entries keep their editor and focus while first edits create the saved block',async()=>{
  for(const original of ['Legacy entry','']){const state=initialState();state.journal[today]=original;const app=await mount(state);
    try{await click('Open page');const editor=document.querySelector('[aria-label="Journal text"]');await act(async()=>{editor.focus();editor.innerHTML='First edit';editor.dispatchEvent(new window.Event('input',{bubbles:true}));});
      assert.equal(document.querySelector('[aria-label="Journal text"]'),editor);assert.equal(document.activeElement,editor);assert.equal(app.state().journal[today],original);assert.equal(app.writes(),0);await click('Save journal');assert.equal(app.state().journal[today],'First edit');assert.equal(app.state().journalBlocks[today][0].text,'First edit');
    }finally{await app.close();}
  }
});
test('Task Details keeps status rules and separates persistent main actions from task options',async()=>{
  const state=initialState();state.quests.push({id:'task',title:'Sample task',description:'Notes',target:25,focus:0,completed:null,project:null,plannedDate:'',reminderTime:''});const app=await mount(state,'details');
  try{assert.ok(find('Edit task'));assert.ok(find('Focus'));assert.equal(find('Delete task'),undefined);assert.equal(document.querySelectorAll('[aria-label="Task status"]').length,1);
    await click('Task options');assert.ok(find('Archive task'));assert.ok(find('Delete task'));await click('Close');
    const select=document.querySelector('[aria-label="Task status"]');await act(async()=>{select.value='done';select.dispatchEvent(new window.Event('change',{bubbles:true}));});assert.ok(app.state().quests[0].completed);assert.equal(find('Focus'),undefined);
  }finally{await app.close();}
});

test('mobile journal recovers a local draft on reopening without committing it until Save',async()=>{
  const seed=initialState();seed.journal[today]='Original words';
  const first=await mount(seed);
  await click('Open page');
  const editor=document.querySelector('[aria-label="Journal text"]');
  await act(async()=>{editor.innerHTML='Recovered words';editor.dispatchEvent(new window.Event('input',{bubbles:true}));});
  assert.equal(first.writes(),0);assert.equal(recovery.size,1);await first.close();
  const second=await mount(seed,'journal',false,true);
  try{await click('Open page');assert.equal(document.querySelector('[aria-label="Journal text"]').textContent,'Recovered words');assert.equal(second.state().journal[today],'Original words');assert.equal(second.writes(),0);
    await click('Save journal');assert.equal(second.writes(),1);assert.equal(second.state().journal[today],'Recovered words');assert.equal(recovery.size,0);
  }finally{await second.close();}
});
test('native journal bridge rejects unsupported formatting commands and preserves its sanitized content',async()=>{
  const changes=[],root=createRoot(document.getElementById('test-root'));await act(async()=>root.render(React.createElement(NativeEditor,{html:'<p>Native sample</p>',externalToolbar:true,onChange:(...value)=>changes.push(value),label:'Native sample'})));
  const messages=[],commands=[];let native;
  try{native=new JSDOM(nativeProps.source.html,{runScripts:'dangerously',beforeParse(w){w.ReactNativeWebView={postMessage:value=>messages.push(JSON.parse(value))};w.document.execCommand=command=>commands.push(command);Object.defineProperty(w.HTMLElement.prototype,'innerText',{get(){return this.textContent;}});}});
    native.window.format('bold');native.window.format('insertHTML');assert.deepEqual(commands,['bold']);assert.match(messages.at(-1).html,/Native sample/);assert.ok(nativeProps.source.html.includes('font:14px'));await act(async()=>nativeProps.onMessage({nativeEvent:{data:JSON.stringify({html:'<p>Native sample<br></p>',text:'Native sample',height:44,focus:false,changed:false})}}));assert.equal(changes.length,0);await act(async()=>nativeProps.onMessage({nativeEvent:{data:JSON.stringify({html:'<p>Edited</p>',text:'Edited',height:44,focus:true,changed:true})}}));assert.equal(changes.length,1);
  }finally{native?.window.close();await act(async()=>root.unmount());}
});

test('journal save failures remain visible and retain the edited text for retry',async()=>{
  const state=initialState(),app=await mount(state,'journal',true);
  try{await click('Open page');const editor=document.querySelector('[aria-label="Journal text"]');await act(async()=>{editor.innerHTML='Keep this unsaved entry';editor.dispatchEvent(new window.Event('input',{bubbles:true}));});assert.equal(app.writes(),0);await click('Save journal');assert.ok(document.body.textContent.includes('Could not save'));assert.equal(app.state().journal[today],'Keep this unsaved entry');}finally{await app.close();}
});
test('habit month access remains in the top switch without a second month-history button',async()=>{
  const state=initialState(),app=await mount(state,'habits');
  try{const tabs=[...document.querySelectorAll('[role="tab"]')].map(e=>e.textContent.toLowerCase());assert.deepEqual(tabs,['today','month']);assert.equal(find('Month history · heatmap & table'),undefined);}finally{await app.close();}
});

test('journal Back leaves editing first, then returns to the calendar without changing saved content',async()=>{
 const state=initialState();state.journal[today]='Keep these words';const app=await mount(state);
 try{await click('Open page');const editor=document.querySelector('[aria-label="Journal text"]');await act(async()=>editor.focus());assert.ok(find('bold'));await app.back();assert.equal(find('bold'),undefined);assert.ok(find('Back to journal calendar'));assert.notEqual(document.activeElement,editor);await app.back();assert.ok(find('Open page'));assert.equal(app.writes(),0);assert.equal(app.state().journal[today],'Keep these words');}finally{await app.close();}
});
test('entry tools disclose one short menu at a time and add blocks in one tap',async()=>{
 const state=initialState();state.journal[today]='Original words';const app=await mount(state);
 try{await click('Open page');await click('Entry tools');assert.ok(find('Add a block'));assert.equal(find('Daily reflection'),undefined);assert.equal(document.querySelector('[aria-label="Search journal"]'),null);await click('Templates');assert.ok(find('Daily reflection'));await click('Back to entry tools');await click('Add a block');assert.ok(find('Add heading'));await click('Add heading');assert.equal(app.writes(),0);await click('Save journal');assert.equal(app.state().journalBlocks[today].at(-1).type,'heading');assert.equal(app.state().journalBlocks[today][0].text,'Original words');}finally{await app.close();}
});

test('focus card separates sound settings from direct full-screen access and keeps timer actions working',async()=>{
  const data=initialState(),actions=[],root=createRoot(document.getElementById('test-root'));
  const task={id:'focus-task',title:'Read',target:25,focus:0};data.quests.push(task);
  await act(async()=>root.render(React.createElement(FocusTimerCard,{data,now:Date.now(),next:task,sharedTimer:{act:async action=>actions.push(action)},update:change=>change(data),onNew(){},onFocus:id=>actions.push(id)})));
  try{
    assert.equal(find('Sound & display ⌄'),undefined);assert.ok(find('Start focus'));assert.ok(find('Take a break'));assert.ok(find('Open full-screen timer'));
    await click('Start focus');await click('Take a break');assert.deepEqual(actions,['focus-task','rest']);
    await click('Focus sound');assert.ok(document.querySelector('[aria-label="Focus volume"]'));await click('rain');assert.equal(data.settings.focusSound,'rain');await click('Close');
    await click('Open full-screen timer');assert.ok(find('Close fullscreen'));await click('Close fullscreen');assert.equal(find('Close fullscreen'),undefined);
  }finally{await act(async()=>root.unmount());}
});

test('pledge ring exposes its percentage and bounds empty or excessive values',async()=>{
  const root=createRoot(document.getElementById('test-root'));
  try{for(const [value,expected] of [[17,17],[0,0],[NaN,0],[125,100],[-5,0]]){
    await act(async()=>root.render(React.createElement(PledgeRing,{value})));
    const ring=document.querySelector('[role="progressbar"]');
    assert.equal(ring.getAttribute('aria-valuenow'),String(expected));assert.ok(ring.textContent.includes(expected+'%'));assert.ok(ring.textContent.includes('FULFILLED'));
  }}finally{await act(async()=>root.unmount());}
});

test('custom pledge editor validates day selection and restores the saved custom schedule',async()=>{
  const seed=initialState();seed.focusPledges=[{from:'2026-11-01',minutes:30,weekdaysOnly:true}];
  const app=await mount(seed,'today');
  try{await click('Edit pledge');await click('Custom');
    for(const day of ['Monday','Tuesday','Wednesday','Thursday','Friday'])await click(day);
    await click('Save pledge');assert.ok(document.body.textContent.includes('Choose at least one focus day'));assert.equal(app.writes(),0);
    await click('Saturday');await click('Save pledge');assert.equal(app.writes(),1);assert.deepEqual(app.state().focusPledges.at(-1).days,[6]);assert.deepEqual(app.state().focusPledges[0],seed.focusPledges[0]);
    assert.ok(document.body.textContent.includes('Rest day today'));await click('Edit pledge');assert.equal(find('Saturday').getAttribute('aria-pressed'),'true');assert.equal(find('Monday').getAttribute('aria-pressed'),'false');
  }finally{await app.close();}
});
