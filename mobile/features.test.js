const test = require('node:test'), assert = require('node:assert/strict');
const { readWorkspace, saveTask, game, timerAction, maintain, writeWorkspace } = require('./workspace');
const { scheduleTask, dayBlocks, setStatus, deleteTask, saveAlarm, journalSnapshot, editableBlocks, updateRecurrence } = require('./features');
const { readChunks, writeChunks } = require('./storageProtocol');
const { focusReport } = require('./domain/focus-report');
const { clockState, collectClockAlerts, clockStopwatchElapsed } = require('./domain/clock');
const { liveTimerTransition, applyLiveTimer } = require('./domain/live-timer');
const { dayHistory, countdownMinutes, pledgeTarget, savePledge, performanceSummary } = require('./features');
const now = +new Date(2026, 11, 1, 12), date = game.dateKey(now);
function task(state) { return saveTask(state, { title: 'Study @3pm', description: '', target: '25', plannedDate: date, project: null }, now); }
test('planner rescheduling keeps one primary block and unscheduling clears the reminder and mention', () => {
  const s = readWorkspace(null), q = task(s);
  scheduleTask(s, q.id, date, '16:30', 45);
  assert.equal(dayBlocks(s, date).length, 1); assert.equal(dayBlocks(s, date)[0].start, 990); assert.match(q.title, /@16:30/);
  scheduleTask(s, q.id, date, '');
  assert.equal(dayBlocks(s, date).length, 0); assert.equal(q.reminderTime, ''); assert.ok(!q.title.includes('@'));
  assert.throws(() => scheduleTask(s, q.id, date, '26:00'), /time/);
});
test('status changes share commitment rules; deletion retains focus history and removes active commitments', () => {
  const s = readWorkspace(null), q = task(s);
  setStatus(s, q, 'progress', now); assert.ok(s.days[date].quests.includes(q.id)); assert.equal(q.inProgress, true);
  timerAction(s, 'focus', now, q.id);
  assert.throws(() => deleteTask(s, q, now), /active/);
  timerAction(s, 'end', now + 60000);
  const history = JSON.stringify(s.sessions);
  deleteTask(s, q, now + 61000);
  assert.equal(JSON.stringify(s.sessions), history); assert.equal(s.days[date].quests.includes(q.id), false);
  assert.equal(dayBlocks(s, date).length, 0); assert.ok(q.deletedAt);
});
test('repeating alarms advance once, stop one-time alarms, and countdown stays independent of focus XP', () => {
  const s = readWorkspace(null), alarm = saveAlarm(s, { time: '13:00', label: 'Class', repeat: true, weekdays: [2], sound: 'morning', snooze: '10' }, now);
  assert.equal(alarm.at, +new Date(2026, 11, 1, 13));
  const clock = clockState(s); clock.timer.endsAt = now + 1000;
  assert.equal(collectClockAlerts(clock, now + 1001).length, 1);
  assert.equal(collectClockAlerts(clock, now + 1002).length, 0);
  const alerts = collectClockAlerts(clock, alarm.at + 1); assert.equal(alerts.length, 1); assert.ok(alarm.at > +new Date(2026, 11, 1, 13));
  assert.equal(s.ledger.length, 0);
  assert.throws(() => saveAlarm(s, { time: '13:00', label: '', repeat: true, weekdays: [], snooze: '10' }, now), /repeat day/);
});
test('journal snapshots aggregate by immutable session project and preserve rich blocks', () => {
  const s = readWorkspace(null), q = task(s); s.projects.push({ id: 'p', name: 'Research' });
  s.sessions = [{ quest: q.id, project: 'p', start: now, duration: 60000, mode: 'focus' }, { quest: q.id, project: 'p', start: now + 60000, duration: 120000, mode: 'focus' }];
  const snapshot = journalSnapshot(s, date); assert.deepEqual(snapshot.snapshot.projects, [{ name: 'Research', time: '3 min' }]);
  editableBlocks(s, date).push({ id: 'rich', type: 'text', text: 'Important', html: '<p><strong>Important</strong></p>' });
  const restored = readWorkspace(writeWorkspace(s)); assert.equal(restored.journalBlocks[date].at(-1).html, '<p><strong>Important</strong></p>');
});
test('report filters clip a midnight-crossing interval and respect its recorded project', () => {
  const s = readWorkspace(null), q = task(s);
  s.sessions = [{ quest: q.id, project: 'original', start: +new Date(2026, 10, 30, 23, 50), duration: 20 * 60000, mode: 'focus' }];
  q.project = 'different';
  assert.equal(focusReport(s.sessions, s.quests, date, date, 'original').total, 10 * 60000);
  assert.equal(focusReport(s.sessions, s.quests, date, date, 'different').total, 0);
});
test('shared timer intervals reconcile once and a paused segment does not double-count after replay', () => {
  const s = readWorkspace(null), q = task(s); s.cloudWorkspaceSync = { liveVersion: null };
  const started = { ...liveTimerTransition({ timer: null }, 'start', { mode: 'focus', quest: q.id, duration: 60000 }, now, () => 'shared'), version: '1' };
  applyLiveTimer(s, started);
  const paused = { ...liveTimerTransition(started, 'pause', {}, now + 10000), version: '2' };
  applyLiveTimer(s, paused); applyLiveTimer(s, paused);
  assert.equal(s.sessions.length, 1); assert.equal(s.quests[0].focus, 10000);
  const resumed = { ...liveTimerTransition(paused, 'resume', {}, now + 20000), version: '3' };
  const ended = { ...liveTimerTransition(resumed, 'end', {}, now + 25000), version: '4' };
  applyLiveTimer(s, ended); assert.equal(s.sessions.length, 2); assert.equal(s.quests[0].focus, 15000);
});
test('chunked storage retains its prior committed generation when a write is interrupted', async () => {
  const map = new Map(), storage = { getItem: async key => map.get(key) ?? null, setItem: async (k, v) => map.set(k, v), multiGet: async keys => keys.map(k => [k, map.get(k) ?? null]), multiSet: async pairs => pairs.forEach(([k,v]) => map.set(k,v)), multiRemove: async keys => keys.forEach(k => map.delete(k)) };
  const contents = 'α'.repeat(400000);
  await writeChunks(storage, contents, 'test', 'first'); assert.equal(await readChunks(storage, 'test'), contents);
  const set = storage.setItem;
  storage.setItem = async (key, value) => { if (key === 'test:head') throw Error('simulated interruption'); return set(key, value); };
  await assert.rejects(writeChunks(storage, 'newer', 'test', 'second'), /interruption/);
  assert.equal(await readChunks(storage, 'test'), contents);
  storage.setItem = set; await writeChunks(storage, 'committed', 'test', 'third'); assert.equal(await readChunks(storage, 'test'), 'committed');
});

test('chunk boundaries preserve emoji when native storage encodes strings as UTF-8', async () => {
  const map = new Map(), encode = value => Buffer.from(value, 'utf8').toString('utf8');
  const storage = { getItem: async k => map.get(k) ?? null, setItem: async (k,v) => map.set(k,encode(v)), multiGet: async keys => keys.map(k => [k,map.get(k) ?? null]), multiSet: async values => values.forEach(([k,v]) => map.set(k,encode(v))), multiRemove: async keys => keys.forEach(k => map.delete(k)) };
  const contents = 'a'.repeat(127999) + '😀' + 'Ω'.repeat(200000);
  await writeChunks(storage, contents, 'unicode', 'one'); assert.equal(await readChunks(storage, 'unicode'), contents);
});

test('rich journal sanitization retains formatting and removes executable HTML', async () => {
  const { JSDOM } = require('jsdom');
  const { sanitizeHtml } = await import('./src/components/richHtml.js');
  const dom = new JSDOM('<!doctype html>');
  const clean = sanitizeHtml('<p onclick="alert(1)"><strong>Keep</strong><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(1)">bad</a><a href="https://example.com">safe</a></p>', dom.window.document);
  assert.match(clean, /<strong>Keep<\/strong>/); assert.match(clean, /https:\/\/example.com/);
  assert.ok(!/onclick|onerror|<script|<img|javascript:/i.test(clean));
  dom.window.close();
});

test('planner and Today clip history across midnight and retain the session project after reassignment', () => {
  const s = readWorkspace(null), q = task(s);
  s.sessions.push({ quest: q.id, project: 'original', mode: 'focus', start: +new Date(2026, 10, 30, 23, 50), duration: 20 * 60000 });
  q.project = 'new';
  assert.equal(dayHistory(s, date)[0].duration, 10 * 60000);
  assert.equal(dayHistory(s, date)[0].start, +new Date(2026, 11, 1));
  assert.equal(dayHistory(s, date, 'new').length, 0);
  assert.equal(dayHistory(s, date, 'original').length, 1);
});

test('countdown start and reset reject invalid values before changing a running timer', () => {
  for (const value of ['', '0', 'NaN', '1.5', '-3', '1441', 'Infinity']) assert.throws(() => countdownMinutes(value), /whole minutes/);
  assert.equal(countdownMinutes('10'), 600000);
});

test('goals preserve dated history, weekday schedules and project-scoped commitments', () => {
  const s = readWorkspace(null), q = task(s);
  savePledge(s, '2026-11-30', '30', true);
  savePledge(s, date, '60', false);
  assert.equal(pledgeTarget(s, '2026-11-30'), 30 * 60000);
  assert.equal(pledgeTarget(s, date), 60 * 60000);
  assert.equal(pledgeTarget({ focusPledges: [{ from: '2026-11-01', minutes: 30, weekdaysOnly: true }] }, '2026-11-29'), 0);
  s.sessions.push({ quest: q.id, mode: 'focus', project: 'original', start: now, duration: 90 * 60000 });
  s.days['2026-11-30'] = { settled: true, quests: [q.id], outcomes: [{ id: q.id, project: 'original', finished: true }] };
  q.project = 'new';
  const all = performanceSummary(s, '2026-11-30', date, '', date);
  assert.equal(all.pledge.pledged, 90 * 60000); assert.equal(all.pledge.fulfilled, 60 * 60000);
  assert.equal(performanceSummary(s, '2026-11-30', date, 'original', date).completed, 1);
  assert.equal(performanceSummary(s, '2026-11-30', date, 'new', date).committed, 0);
  assert.equal(performanceSummary(s, '2026-11-30', date, 'original', date).habits, null);
  assert.throws(() => savePledge(s, date, 'no', false), /goal/);
});

test('custom pledge days preserve earlier goals and exclude rest-day focus from fulfillment', () => {
  const s=readWorkspace(null);
  savePledge(s,'2026-11-30',20,true);
  savePledge(s,'2026-12-01',30,false,[2,4,6,2]);
  assert.equal(pledgeTarget(s,'2026-11-30'),20*60000);
  assert.equal(pledgeTarget(s,'2026-12-01'),30*60000);
  assert.equal(pledgeTarget(s,'2026-12-02'),0);
  assert.equal(pledgeTarget(s,'2026-12-05'),30*60000);
  assert.deepEqual(s.focusPledges[1].days,[2,4,6]);
  s.sessions.push({quest:null,mode:'focus',start:+new Date('2026-12-01T10:00:00'),duration:45*60000},{quest:null,mode:'focus',start:+new Date('2026-12-02T10:00:00'),duration:20*60000});
  const progress=performanceSummary(s,'2026-12-01','2026-12-14','','2026-12-14').pledge;
  assert.equal(progress.pledged,6*30*60000);assert.equal(progress.fulfilled,30*60000);
  const original=JSON.stringify(s.focusPledges);
  for(const days of [[],[-1],[7],[1.5],['1'],null])assert.throws(()=>savePledge(s,'2026-12-15',30,false,days),/focus day/);
  assert.equal(JSON.stringify(s.focusPledges),original);
});

test('alarm routing identifies the right alarm even when labels match; malformed imports are rejected', () => {
  const s = readWorkspace(null);
  const a = saveAlarm(s, { time: '13:00', label: 'Same', sound: 'cascade', snooze: '5' }, now);
  saveAlarm(s, { time: '14:00', label: 'Same', sound: 'morning', snooze: '10' }, now);
  maintain(s, now + 61 * 60000);
  assert.equal(s.ringingAlarm.alarmId, a.id); assert.equal(s.ringingAlarm.sound, 'cascade');
  s.habitMonths[date.slice(0, 7)] = {};
  assert.throws(() => readWorkspace(writeWorkspace(s)), /could not be opened/);
});

test('six-month demo has coherent history, survives a round trip and cannot enable cloud sync', () => {
  const { createDemoProfile } = require('./demoProfile');
  const { enableSync, TEST_UID } = require('./src/cloud/protocol');
  const s = createDemoProfile(now);
  assert.equal(s.demoProfile.through, date); assert.ok(s.quests.length >= 400); assert.ok(s.sessions.length >= 300);
  assert.ok(Object.keys(s.journal).length >= 100); assert.ok(Object.keys(s.habitMonths).length >= 6);
  assert.equal(s.settings.nativeNotifications, false); assert.equal(s.timer, null); assert.equal(s.cloudWorkspaceSync, undefined);
  assert.throws(() => enableSync(s, TEST_UID, () => 'demo-operation'), /demo profile stays local/);
  assert.equal(s.cloudWorkspaceSync, undefined);
  assert.ok(s.sessions.every(session => session.start + session.duration <= now));
  assert.ok(s.quests.filter(q => q.completed).every(q => q.completed <= now));
  assert.equal(readWorkspace(writeWorkspace(s)).demoProfile.id, s.demoProfile.id);
  assert.equal(maintain(s, now), false);
});

test('calendar months cross year boundaries and heatmap cells preserve leap-day weekday positions', () => {
  const { moveMonth, habitMonthCells } = require('./mobileViews');
  assert.equal(moveMonth('2026-12', 1), '2027-01'); assert.equal(moveMonth('2026-01', -1), '2025-12');
  const cells = habitMonthCells('2024-02');
  assert.equal(cells.length, 42); assert.equal(cells.filter(Boolean).length, 29);
  assert.equal(cells[4], '2024-02-01'); assert.equal(cells[32], '2024-02-29');
});

test('habit reports merge identities across months, exclude unfinished today and calculate streaks', () => {
  const { habitPerformance } = require('./features');
  const s = readWorkspace(null);
  s.habitMonths = { '2026-11': [{ id: 'old', identityId: 'reading', name: 'Read', xpStart: '2026-11-29', checked: { '2026-11-29': true, '2026-11-30': true } }], '2026-12': [{ id: 'new', identityId: 'reading', name: 'Read', xpStart: date, checked: {} }] };
  const result = habitPerformance(s, '2026-11-29', date, date);
  assert.equal(result.length, 1); assert.equal(result[0].eligible, 2); assert.equal(result[0].kept, 2); assert.equal(result[0].current, 2); assert.equal(result[0].longest, 2);
  s.habitMonths['2026-12'][0].checked[date] = true;
  const checked = habitPerformance(s, '2026-11-29', date, date)[0];
  assert.equal(checked.current, 3); assert.equal(checked.eligible, 2); assert.equal(checked.average, 3);
});

test('task follow-through excludes an open cutoff and keeps settled historical outcomes', () => {
  const s = readWorkspace(null), q = task(s);
  s.days[date] = { due: now + 3600000, quests: [q.id], settled: false };
  assert.equal(performanceSummary(s, date, date, '', date, now).committed, 0);
  s.days[date] = { due: now - 1000, quests: [q.id], settled: true, outcomes: [{ id: q.id, project: 'original', finished: true }] };
  q.project = 'new';
  assert.equal(performanceSummary(s, date, date, 'original', date, now).completed, 1);
  assert.equal(performanceSummary(s, date, date, 'new', date, now).committed, 0);
});

test('Clock swipe offsets select adjacent panels without wrapping past either end', () => {
  const { clockPage, CLOCK_MODES } = require('./mobileViews');
  assert.deepEqual(CLOCK_MODES, ['Clock', 'Timer', 'Stopwatch', 'Alarms']);
  assert.equal(clockPage(360, 360), 1); assert.equal(clockPage(720, 360), 2);
  assert.equal(clockPage(-70, 360), 0); assert.equal(clockPage(99999, 360), 3); assert.equal(clockPage(10, 0), 0);
});

test('journal snapshots show finished historical commitments while later completions stay unfinished', () => {
  const { journalSnapshot } = require('./features');
  const s=readWorkspace(null),day='2026-12-02';
  s.quests.push({id:'planning',title:'Planning',target:25,focus:0,completed:+new Date('2026-12-01T11:00:00')},
    {id:'later',title:'Later',target:25,focus:0,completed:+new Date('2026-12-03T11:00:00')});
  s.days[day]={due:+new Date('2026-12-02T06:00:00'),quests:['planning','later'],settled:true,outcomes:[{id:'planning',finished:true},{id:'later',finished:false}]};
  const snapshot=journalSnapshot(s,day).snapshot;
  assert.equal(snapshot.completed,1);assert.equal(snapshot.tasks,2);
  assert.deepEqual(snapshot.taskList.map(t=>t.done),[true,false]);
});
