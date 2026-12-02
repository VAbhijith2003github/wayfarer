const { journalTaskDone } = require('./domain/journal-task-status');
const { game, makeId, visibleTasks } = require('./workspace');
const recurrence = require('./domain/recurrence');
const { focusReport } = require('./domain/focus-report');
const { validQuestDate, shiftQuestDay } = require('./domain/task-dates');
const { nextAlarmOccurrence, clockState } = require('./domain/clock');
const validTime = time => /^([01]\d|2[0-3]):[0-5]\d$/.test(time || '');

function notify(state, title, body, now = Date.now(), extra = {}) {
  (state.notifications ??= []).unshift({ id: makeId(), title, body, at: now, read: false, ...extra });
}
function scheduleTask(state, taskId, date, time, duration) {
  const task = state.quests.find(q => q.id === taskId);
  if (!task || task.deletedAt || task.archivedAt) throw Error('Task is no longer available.');
  if (time && (!validQuestDate(date) || !validTime(time))) throw Error('Choose a date and a time in HH:MM format.');
  if (duration != null && (!Number.isInteger(Number(duration)) || duration < 1 || duration > 1440)) throw Error('Block duration must be 1–1440 minutes.');
  task.plannedDate = date || '';
  task.reminderTime = time || '';
  if (duration != null) task.scheduleDuration = Number(duration);
  delete task.reminderSentFor;
  for (const key of ['title', 'description']) if (task[key]) task[key] = task[key].replace(/(^|\s)@\s*(?:\d{1,2}(?::[0-5]\d)?\s*[ap]m\b|\d{1,2}:[0-5]\d\b)/gi, (_, gap) => time ? gap + '@' + time : '').trim();
  return task;
}
function dayBlocks(state, date) {
  const tasks = visibleTasks(state);
  return [...(state.plannerBlocks ?? []).filter(b => b.date === date && (!b.taskId || tasks.some(q => q.id === b.taskId))),
    ...tasks.filter(q => q.plannedDate === date && validTime(q.reminderTime)).map(q => {
      const [hour, minute] = q.reminderTime.split(':').map(Number), start = hour * 60 + minute;
      return { id: 'primary:' + q.id, taskId: q.id, date, start, end: Math.min(1440, start + (q.scheduleDuration ?? q.target)), primary: true };
    })].sort((a, b) => a.start - b.start);
}
function dayHistory(state, date, project = '') {
  const start = +new Date(date + 'T00:00:00'), end = +new Date(shiftQuestDay(date, 1) + 'T00:00:00');
  return state.sessions.filter(s => s.mode === 'focus' && Number.isFinite(s.start) && Number.isFinite(s.duration))
    .map(s => ({ ...s, project: Object.hasOwn(s, 'project') ? s.project : state.quests.find(q => q.id === s.quest)?.project ?? null,
      start: Math.max(start, s.start), duration: Math.max(0, Math.min(end, s.start + s.duration) - Math.max(start, s.start)) }))
    .filter(s => s.duration > 0 && (!project || s.project === project)).sort((a, b) => a.start - b.start);
}
function countdownMinutes(value) {
  const minutes = Number(value);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) throw Error('Choose 1–1440 whole minutes.');
  return minutes * 60000;
}
function pledgeDays(plan) {
  return Array.isArray(plan?.days) ? [...new Set(plan.days.filter(day=>Number.isInteger(day)&&day>=0&&day<=6))] : plan?.weekdaysOnly ? [1,2,3,4,5] : [0,1,2,3,4,5,6];
}
function savePledge(state, date, minutes, weekdaysOnly, days) {
  minutes = Number(minutes);
  if (!validQuestDate(date) || !Number.isInteger(minutes) || minutes < 0 || minutes > 1440) throw Error('Choose a focus goal from 0 to 1440 minutes.');
  if (days !== undefined && (!Array.isArray(days) || !days.length || days.some(day=>!Number.isInteger(day)||day<0||day>6))) throw Error('Choose at least one focus day.');
  state.focusPledges = [...(state.focusPledges || []).filter(p => p.from !== date), { from: date, minutes, weekdaysOnly: !!weekdaysOnly, ...(days === undefined ? {} : {days:[...new Set(days)].sort()}) }];
}
function pledgeTarget(state, date) {
  const plan = (state.focusPledges || []).filter(p => validQuestDate(p?.from) && p.from <= date && Number.isInteger(p.minutes) && p.minutes >= 0 && p.minutes <= 1440).sort((a, b) => a.from.localeCompare(b.from)).at(-1);
  const weekday = new Date(date + 'T12:00:00').getDay();
  return plan && pledgeDays(plan).includes(weekday) ? plan.minutes * 60000 : 0;
}
function performanceSummary(state, from, through, project = '', today = game.dateKey(Date.now()), now = Date.now()) {
  let committed = 0, completed = 0;
  for (const [date, day] of Object.entries(state.days)) if (date >= from && date <= through && date <= today) {
    if (!day.settled && day.due > now) continue;
    const outcomes = day.settled && Array.isArray(day.outcomes) ? day.outcomes : (day.quests || []).map(id => {
      const task = state.quests.find(q => q.id === id);
      return task && { id, project: task.project, finished: !!task.completed && task.completed < day.due };
    }).filter(Boolean);
    for (const outcome of outcomes) if (!project || outcome.project === project) { committed++; if (outcome.finished) completed++; }
  }
  if (project) return { committed, completed, habits: null, pledge: null };
  let habitChecks = 0, habitPossible = 0, pledged = 0, fulfilled = 0;
  const cutoff = through < today ? through : today;
  const report = cutoff >= from ? focusReport(state.sessions, state.quests, from, cutoff, '', true) : { daily: new Map() };
  const plans = (state.focusPledges || []).filter(p => validQuestDate(p?.from) && Number.isInteger(p.minutes) && p.minutes >= 0 && p.minutes <= 1440).sort((a, b) => a.from.localeCompare(b.from));
  for (let i = 0; i < plans.length; i++) {
    const plan = plans[i], begin = plan.from > from ? plan.from : from;
    const finish = plans[i + 1] && plans[i + 1].from <= cutoff ? shiftQuestDay(plans[i + 1].from, -1) : cutoff;
    if (finish < begin) continue;
    const count = Math.round((Date.parse(finish + 'T00:00:00Z') - Date.parse(begin + 'T00:00:00Z')) / 86400000) + 1;
    const days = pledgeDays(plan);
    let included = Math.floor(count / 7) * days.length;
    const weekday = new Date(begin + 'T12:00:00').getDay();
    for (let n = 0; n < count % 7; n++) if (days.includes((weekday + n) % 7)) included++;
    pledged += included * plan.minutes * 60000;
  }
  for (const [offset, value] of report.daily) fulfilled += Math.min(pledgeTarget(state, shiftQuestDay(from, offset)), value);
  for (const [month, rows] of Object.entries(state.habitMonths || {})) {
    if (month < from.slice(0, 7) || month > cutoff.slice(0, 7)) continue;
    const count = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
    for (const habit of rows) for (let i = 1; i <= count; i++) {
      const date = month + '-' + String(i).padStart(2, '0');
      if (date < from || date > cutoff || date < (habit.xpStart || month + '-01')) continue;
      habitPossible++; if (habit.checked?.[date]) habitChecks++;
    }
  }
  return { committed, completed, habits: { checked: habitChecks, possible: habitPossible }, pledge: { pledged, fulfilled } };
}
function habitPerformance(state, from, through, today = game.dateKey(Date.now())) {
  const cutoff = through < today ? through : today, groups = new Map();
  for (const [month, habits] of Object.entries(state.habitMonths || {})) {
    if (month < from.slice(0, 7) || month > cutoff.slice(0, 7) || !validQuestDate(month + '-01')) continue;
    for (const habit of habits) {
      const key = habit.identityId || month + ':' + habit.id, group = groups.get(key) || { key, name: habit.name, days: new Map() };
      const first = [month + '-01', habit.xpStart || month + '-01', from].sort().at(-1);
      for (let date = first; date.startsWith(month + '-') && date <= cutoff; date = shiftQuestDay(date, 1)) group.days.set(date, !!(group.days.get(date) || habit.checked?.[date]));
      groups.set(key, group);
    }
  }
  return [...groups.values()].map(group => {
    let kept = 0, eligible = 0, current = 0, longest = 0, totalRunDays = 0, runs = 0, previous = null;
    for (const [day, checked] of [...group.days].sort(([a], [b]) => a.localeCompare(b))) {
      if (day < today) { eligible++; if (checked) kept++; }
      if (day === today && !checked) continue;
      if (previous && shiftQuestDay(previous, 1) !== day) current = 0;
      previous = day;
      if (checked) { if (!current) runs++; current++; totalRunDays++; longest = Math.max(longest, current); } else current = 0;
    }
    if (previous && previous < shiftQuestDay(cutoff, -1)) current = 0;
    return { key: group.key, name: group.name, kept, eligible, current, longest, average: runs ? totalRunDays / runs : 0 };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
function setStatus(state, task, status, now) {
  if (game.isFocusLocked(state, task)) throw Error('End this task’s active focus session before changing its status.');
  if (status === 'done') { if (!task.completed) game.complete(state, task, now); return; }
  if (task.completed) game.undoCompletion(state, task);
  const today = game.dayInfo(state, now).key;
  if (status === 'backlog') {
    const day = state.days[today];
    if (day && !day.settled) day.quests = day.quests.filter(id => id !== task.id);
    if (task.recurrenceId) task.recurringCommitmentSkippedOn = today;
    task.inProgress = false;
  } else { game.commit(state, task, now); task.inProgress = status === 'progress'; }
}
function deleteTask(state, task, now) {
  if (game.isFocusLocked(state, task)) throw Error('End the active focus session before deleting this task.');
  task.deletedAt = now;
  task.inProgress = false;
  for (const day of Object.values(state.days)) if (!day.settled) day.quests = day.quests.filter(id => id !== task.id);
  state.plannerBlocks = (state.plannerBlocks ?? []).filter(b => b.taskId !== task.id);
  task.reminderTime = '';
}
function archiveTask(state, task, now) {
  if (!task || task.deletedAt) throw Error('Task is no longer available.');
  if (task.completed) throw Error('Only unfinished tasks can be archived.');
  if (game.isFocusLocked(state, task)) throw Error('End the active focus session before archiving this task.');
  task.archivedAt = now;
  for (const day of Object.values(state.days)) if (!day.settled) day.quests = day.quests.filter(id => id !== task.id);
}
function restoreTask(state, task) {
  if (!task || task.deletedAt) throw Error('Task is no longer available.');
  delete task.archivedAt;
}
function saveAlarm(state, draft, now) {
  if (!validTime(draft.time)) throw Error('Enter an alarm time in HH:MM format.');
  const days = draft.repeat ? [...new Set(draft.weekdays)].filter(d => Number.isInteger(d) && d >= 0 && d <= 6) : [];
  if (draft.repeat && !days.length) throw Error('Choose at least one repeat day.');
  if (!Number.isInteger(Number(draft.snooze || 10)) || draft.snooze < 1 || draft.snooze > 60) throw Error('Choose a snooze duration from 1 to 60 minutes.');
  let at;
  if (days.length) at = nextAlarmOccurrence(draft.time, days, now, now);
  else {
    const date = new Date(now); const [h, m] = draft.time.split(':').map(Number); date.setHours(h, m, 0, 0);
    if (+date <= now) date.setDate(date.getDate() + 1);
    at = +date;
  }
  const alarms = clockState(state).alarms, existing = alarms.find(a => a.id === draft.id);
  const alarm = { id: existing?.id || makeId(), time: draft.time, label: draft.label.trim() || 'Alarm', at, weekdays: days, enabled: true, rang: false, sound: draft.sound || 'morning', snooze: Number(draft.snooze) || 10 };
  if (existing) Object.assign(existing, alarm); else alarms.push(alarm);
  return alarm;
}
function journalSnapshot(state, date) {
  const report = focusReport(state.sessions, state.quests, date, date);
  const completed = state.quests.filter(q => !q.deletedAt && q.completed && game.dateKey(q.completed) === date);
  const tasks = visibleTasks(state).filter(q => q.plannedDate === date || state.days[date]?.quests.includes(q.id) || completed.includes(q) || report.tasks.some(t => t.id === q.id));
  const completedCount=tasks.filter(task=>journalTaskDone(state,task,date)).length;
  const projects = new Map();
  for (const task of report.tasks) {
    const name = state.projects.find(p => p.id === task.project)?.name || 'Unassigned';
    projects.set(name, (projects.get(name) || 0) + task.duration);
  }
  const habits = state.habitMonths[date.slice(0, 7)] || [];
  const duration = value => Math.floor(value / 60000) + ' min';
  return { id: makeId(), type: 'snapshot', text: `Logged ${duration(report.total)} of focus and completed ${completedCount} tasks.`, snapshot: {
    date, focus: duration(report.total), completed: completedCount, tasks: tasks.length,
    habits: `${habits.filter(h => h.checked[date]).length} / ${habits.length}`,
    projects: [...projects].map(([name, time]) => ({ name, time: duration(time) })), taskList: tasks.map(q => ({ name: q.title, done: journalTaskDone(state,q,date) })),
  } };
}
function editableBlocks(state, date) {
  const blocks = (state.journalBlocks ??= {});
  if (!blocks[date]?.length) blocks[date] = [{ id: makeId(), type: 'text', text: state.journal[date] || '' }];
  return blocks[date];
}
function updateRecurrence(state, rule, draft, now) {
  if (!validQuestDate(draft.startDate) || (draft.endDate && (!validQuestDate(draft.endDate) || draft.endDate < draft.startDate)) || !['daily', 'weekly', 'weekdays', 'custom'].includes(draft.cadence)) throw Error('Choose a valid recurring schedule.');
  if (draft.cadence === 'custom' && !draft.weekdays.length) throw Error('Choose repeat days.');
  if (!Number.isInteger(Number(draft.interval || 1)) || draft.interval < 1 || draft.interval > 8) throw Error('Choose a repeat interval from 1 to 8 weeks.');
  recurrence.editSchedule(state, rule, { cadence: draft.cadence, startDate: draft.startDate, endDate: draft.endDate, weekdays: draft.weekdays, interval: Number(draft.interval) || 1 }, now);
}
module.exports = { validTime, notify, scheduleTask, dayBlocks, dayHistory, countdownMinutes, savePledge, pledgeTarget, performanceSummary, habitPerformance, setStatus, deleteTask, archiveTask, restoreTask, saveAlarm, journalSnapshot, editableBlocks, updateRecurrence };
