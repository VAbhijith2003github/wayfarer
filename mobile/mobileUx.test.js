const test = require('node:test');
const assert = require('node:assert/strict');
const { createAmbientMixer } = require('./src/native/ambientMixer');
const { backDestination } = require('./src/navigation/backDestination');
test('journal formatting exposes only supported editor commands and uses compact reading sizes', () => {
  const { journalCommands, journalFontSize } = require('./src/components/journalFormatting');
  assert.ok(journalCommands.includes('bold'));
  assert.ok(journalCommands.includes('insertOrderedList'));
  for (const command of ['insertHTML', 'createLink', 'bold);alert(1)//']) assert.equal(journalCommands.includes(command), false);
  assert.equal(journalFontSize('heading'), 16);
  for (const type of ['text', 'check', 'quote', 'callout']) assert.equal(journalFontSize(type), 14);
});
test('bottom navigation keeps secondary screens under More and task subviews under Tasks', () => {
  const { primarySections, mobileSection } = require('./src/navigation/mobileSections');
  assert.equal(primarySections.length, 5);
  for (const section of ['Overview', 'Tasks', 'Journal', 'Habit tracker', 'More']) assert.equal(mobileSection(section), section);
  for (const section of ['Reports', 'Clock', 'Notifications', 'Settings']) assert.equal(mobileSection(section), 'More');
  for (const section of ['Planner', 'Recurring', 'Archived']) assert.equal(mobileSection(section), 'Tasks');
  const history = [{ tab: 'Overview', params: {} }, { tab: 'More', params: {} }];
  assert.equal(backDestination({ handlers: [], history, section: 'Reports' }).route.tab, 'More');
  assert.equal(backDestination({ handlers: [], history, section: 'More' }).route.tab, 'Overview');
});
function fixture() {
  let time = 0, nextId = 0; const jobs = new Map();
  const clock = { now: () => time, setInterval: fn => { jobs.set(++nextId, fn); return nextId; }, clearInterval: id => jobs.delete(id) };
  const advance = ms => { for (let i=0;i<ms;i+=16) { time+=16; for(const [id,fn] of [...jobs]) if(jobs.has(id)) fn(); } };
  const players = [0,1].map(() => ({ volume: 0, isLoaded: false, playing: false, source: null, replace(source) { this.source=source;this.isLoaded=false; }, play() { this.playing=true; }, pause() { this.playing=false; } }));
  const messages = []; const mixer = createAmbientMixer(players, { rain:'rain', sea:'sea', music:'music' }, message => messages.push(message), clock);
  return { mixer, players, advance, jobs, messages };
}
test('ambient switching keeps the current track until its replacement loads, then crossfades', () => {
  const {mixer, players:p,advance}=fixture();
  mixer.set({key:'rain',playing:true,volume:.6}); p[0].isLoaded=true; advance(500);
  assert.equal(p[0].volume,.6); assert.equal(p[0].playing,true);
  mixer.set({key:'sea'}); advance(400); assert.equal(p[0].volume,.6); assert.equal(p[1].playing,false);
  p[1].isLoaded=true; advance(150); assert.ok(p[0].volume>0&&p[1].volume>0);
  advance(500); assert.equal(p[1].volume,.6); assert.equal(p[0].playing,false);
});
test('rapid sound selections, live volume, off and disposal cancel stale playback work', () => {
  const {mixer,players:p,advance,jobs}=fixture();
  mixer.set({key:'rain',playing:true,volume:.5}); p[0].isLoaded=true; advance(500);
  mixer.set({key:'sea'}); mixer.set({key:'music'});
  assert.equal(p[1].source,'music'); p[1].isLoaded=true; advance(500);
  mixer.setVolume(.12); advance(500); assert.equal(p[1].volume,.12);
  mixer.set({key:'off'}); advance(300); assert.ok(p.every(x=>!x.playing&&x.volume===0));
  mixer.set({key:'sea'}); mixer.dispose(); advance(500); assert.equal(jobs.size,0); assert.ok(p.every(x=>!x.playing));
});
test('Back closes local overlays before navigating through previous sections', () => {
  const history=[{tab:'Overview',params:{}},{tab:'Tasks',params:{project:'test'}}];
  const state={drawer:true,editor:true,details:true,handlers:[],history,section:'Reports'};
  assert.equal(backDestination(state).kind,'drawer');assert.equal(history.length,2);
  state.drawer=false;assert.equal(backDestination(state).kind,'editor');state.editor=false;
  assert.equal(backDestination(state).kind,'details');state.details=false;
  let called=0;state.handlers=[()=>{called++;return true;}];assert.equal(backDestination(state).kind,'handled');assert.equal(called,1);assert.equal(history.length,2);
  state.handlers=[];assert.deepEqual(backDestination(state).route,{tab:'Tasks',params:{project:'test'}});
  assert.equal(backDestination(state).route.tab,'Overview');assert.equal(backDestination(state).route.tab,'Overview');
  state.section='Overview';assert.equal(backDestination(state).kind,'exit');
});

test('archiving removes only open commitments and restoring preserves task content and focus history', () => {
  const { readWorkspace, visibleTasks, writeWorkspace } = require('./workspace');
  const { archiveTask,restoreTask,dayBlocks } = require('./features');
  const state=readWorkspace(null), now=+new Date('2026-12-01T12:00:00');
  const q={id:'archive-test',title:'Keep my task',description:'Notes',project:'project',plannedDate:'2026-12-01',reminderTime:'15:00',target:25,focus:60000,completed:null};
  state.quests.push(q);state.days={'2026-11-30':{settled:true,quests:[q.id]},'2026-12-01':{settled:false,quests:[q.id]}};
  state.sessions=[{quest:q.id,project:'project',mode:'focus',start:now-60000,duration:60000}];const sessions=JSON.stringify(state.sessions);
  archiveTask(state,q,now);
  assert.equal(visibleTasks(state).length,0);assert.equal(dayBlocks(state,'2026-12-01').length,0);
  assert.deepEqual(state.days['2026-12-01'].quests,[]);assert.deepEqual(state.days['2026-11-30'].quests,[q.id]);
  const roundTrip=readWorkspace(writeWorkspace(state));assert.equal(roundTrip.quests[0].archivedAt,now);
  restoreTask(state,q);assert.equal(visibleTasks(state).length,1);assert.equal(q.description,'Notes');assert.equal(q.reminderTime,'15:00');assert.equal(JSON.stringify(state.sessions),sessions);
  assert.deepEqual(state.days['2026-12-01'].quests,[]);
});
test('a 30-day chart includes every date and final-day focus, while long ranges stay bounded', () => {
  const {reportChartWindow}=require('./mobileViews'),{focusReport}=require('./domain/focus-report'),{shiftQuestDay}=require('./domain/task-dates');
  const from='2026-11-02',through='2026-12-01',report=focusReport([{quest:'q',project:null,mode:'focus',start:+new Date(through+'T10:00:00'),duration:60000}],[],from,through,'',true);
  const window=reportChartWindow(report.dayCount);assert.equal(window.pages,1);assert.equal(window.count,30);
  assert.equal(shiftQuestDay(from,window.offset+window.count-1),through);assert.equal(report.daily.get(29),60000);
  assert.deepEqual(reportChartWindow(365,4),{offset:360,count:5,pages:5});
});

test('settings reject impossible times and numeric boundaries with field-specific errors', () => {
  const {validateSettings}=require('./settingsForm');
  const valid={focus:'45',rest:'10',cutoff:'00:00',reminderTime:'09:00',taskReminderLead:'10',theme:'porcelain'};
  assert.deepEqual(validateSettings(valid).errors,{});assert.equal(validateSettings(valid).value.focus,45);
  for(const time of ['25:99','24:00','12:60','', '9:00']) assert.ok(validateSettings({...valid,reminderTime:time}).errors.reminderTime);
  for(const time of ['00:00','23:59']) assert.equal(validateSettings({...valid,reminderTime:time}).errors.reminderTime,undefined);
  for(const value of ['', '0','121','2.5','abc']) assert.match(validateSettings({...valid,focus:value}).errors.focus,/Focus minutes.*1 to 120/);
  assert.match(validateSettings({...valid,rest:'61'}).errors.rest,/Break minutes/);
  assert.match(validateSettings({...valid,cutoff:'25:00'}).errors.cutoff,/cutoff/);
  for(const value of ['', '-1','1441']) assert.match(validateSettings({...valid,taskReminderLead:value}).errors.taskReminderLead,/Reminder lead/);
});
test('settings draft restoration preserves edits while retaining unrelated newer saved preferences', () => {
  const {restoreSettingsDraft}=require('./settingsForm');
  const base={focus:45,rest:10,theme:'porcelain',focusVolume:.3};
  const cached={base,draft:{...base,focus:'46'}};
  const latest={...base,focusVolume:.6,notificationBell:'soft'};
  assert.deepEqual(restoreSettingsDraft(latest,cached),{...latest,focus:'46'});
  assert.deepEqual(restoreSettingsDraft(latest,null),latest);
  assert.equal(base.focus,45);assert.equal(latest.focus,45);
});
