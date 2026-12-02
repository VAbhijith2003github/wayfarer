const game = require('./domain/game');
const recurrence = require('./domain/recurrence');
const { validQuestDate } = require('./domain/task-dates');
const { mentionedTaskTime } = require('./domain/task-reminders');
const { dueTaskReminders } = require('./domain/task-reminders');
const { clockState, collectClockAlerts } = require('./domain/clock');

function readWorkspace(value) {
  if (value === null) return game.enableProductivity(game.initialState());
  const { version, state } = JSON.parse(value);
  if (version !== 1 || !Array.isArray(state?.quests) || !Array.isArray(state.sessions) ||
      !Array.isArray(state.projects) || !Array.isArray(state.areas) || !Array.isArray(state.ledger) ||
      !state.settings || Array.isArray(state.settings) || !state.days || Array.isArray(state.days) || !state.journal || Array.isArray(state.journal) ||
      !state.habitMonths || Array.isArray(state.habitMonths) ||
      state.quests.some(q => !q || typeof q.id !== 'string' || typeof q.title !== 'string' || !Number.isFinite(q.focus) || !Number.isFinite(q.target)) ||
      state.sessions.some(s => !s || !Number.isFinite(s.start) || !Number.isFinite(s.duration) || s.duration < 0) ||
      Object.values(state.days).some(d => !d || !Array.isArray(d.quests)) ||
      Object.values(state.habitMonths).some(rows => !Array.isArray(rows) || rows.some(h => !h || typeof h.id !== 'string' || typeof h.name !== 'string' || !h.checked || Array.isArray(h.checked))) ||
      state.clock && (!state.clock.timer || !state.clock.stopwatch || !Array.isArray(state.clock.alarms))) {
    throw Error('The saved workspace could not be opened.');
  }
  return game.enableProductivity(state);
}

function writeWorkspace(state, now = Date.now()) {
  return JSON.stringify({ version: 1, savedAt: now, state });
}

function maintain(state, now) {
  const previousTimer = state.timer;
  const reconciled = recurrence.reconcileElapsed(state, now);
  const generated = recurrence.generate(state, now);
  const committed = recurrence.commitScheduled(state, now);
  const advanced = game.tick(state, now);
  let alerted = false;
  const addAlert = (title, body, extra = {}) => {
    (state.notifications ??= []).unshift({ id: makeId(), title, body, at: now, read: false, ...extra }); alerted = true;
  };
  if (previousTimer && !state.timer) {
    if (previousTimer.mode === 'focus') state.mobileBreakReady = true;
    addAlert(previousTimer.mode === 'focus' ? 'Focus complete' : 'Break complete', previousTimer.mode === 'focus' ? 'Take a break when you’re ready.' : 'Ready for another focus session?');
  }
  const clock = clockState(state);
  const dueAlarms = clock.alarms.filter(a => a.enabled !== false && !a.rang && a.at <= now);
  for (const alert of collectClockAlerts(clock, now)) {
    if (alert.title === 'Alarm') alert.alarmId = dueAlarms.shift()?.id;
    addAlert(alert.title, alert.body);
    if (alert.title === 'Alarm') state.ringingAlarm = { ...alert, at: now };
  }
  for (const task of dueTaskReminders(state.quests, now, state.settings.taskReminderLead ?? 10)) {
    task.reminderSentFor = +new Date(task.plannedDate + 'T' + task.reminderTime);
    addAlert('Task reminder', task.title, { taskId: task.id });
  }
  if (state.settings.dailyReminder && /^\d\d:\d\d$/.test(state.settings.reminderTime || '')) {
    const date = game.dateKey(now), due = +new Date(date + 'T' + state.settings.reminderTime);
    const key = date + ':' + state.settings.reminderTime;
    if (now >= due && state.mobileReminderSent !== key) {
      state.mobileReminderSent = key;
      const unfinished = visibleTasks(state).filter(q => !q.completed && (q.plannedDate === date || state.days[date]?.quests.includes(q.id)));
      if (unfinished.length) addAlert('Today’s plan', `${unfinished.length} tasks remain today.`);
      alerted = true;
    }
  }
  return Boolean(reconciled || generated || committed || advanced || alerted);
}

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function saveTask(state, draft, now) {
  let title = draft.title.trim();
  const plannedDate = draft.plannedDate.trim();
  const target = Number(draft.target);
  if (!title) throw Error('Enter a task name.');
  if (plannedDate && !validQuestDate(plannedDate)) throw Error('Enter a real date in YYYY-MM-DD format.');
  if (!Number.isInteger(target) || target < 1 || target > 1440) throw Error('Enter a focus target from 1 to 1440 minutes.');
  const task = draft.id ? state.quests.find(item => item.id === draft.id) : null;
  if (draft.id && !task) throw Error('This task is no longer available.');
  let description = draft.description.trim();
  const mention = mentionedTaskTime(title, description);
  const reminderTime = typeof draft.scheduledTime === 'string' ? draft.scheduledTime : task && mentionedTaskTime(task.title, task.description ?? '') === mention
    ? task.reminderTime ?? mention : mention;
  if (reminderTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)) throw Error('Choose a valid schedule time.');
  const rewrite = value => value.replace(/(^|\s)@\s*(?:\d{1,2}(?::[0-5]\d)?\s*[ap]m\b|\d{1,2}:[0-5]\d\b)/gi, (_, gap) => reminderTime ? gap + '@' + reminderTime : '').trim();
  if (mention !== reminderTime) { title = rewrite(title); description = rewrite(description); }
  const fields = { title, plannedDate: plannedDate || (reminderTime ? game.dateKey(now) : ''), target, description, reminderTime };
  if (task) {
    Object.assign(task, fields);
    game.assignTaskProject(state, task, draft.project);
    return task;
  }
  const created = { ...fields, id: makeId(), created: now, area: null, project: draft.project,
    focus: 0, completed: null, inProgress: false };
  if (['daily', 'weekdays', 'weekly', 'custom'].includes(draft.cadence)) {
    if (draft.endDate && (!validQuestDate(draft.endDate) || draft.endDate < (plannedDate || game.dateKey(now)))) throw Error('Choose a valid recurrence end date.');
    if (draft.cadence === 'custom' && (!draft.weekdays?.length || !Number.isInteger(Number(draft.interval)) || draft.interval < 1 || draft.interval > 8)) throw Error('Choose repeat days and an interval from 1 to 8 weeks.');
    const rule = { ...created, cadence: draft.cadence, active: true,
      startDate: plannedDate || game.dateKey(now), endDate: draft.endDate || '', weekdays: draft.weekdays || [], interval: Number(draft.interval) || 1 };
    (state.recurringQuests ??= []).push(rule);
    recurrence.generate(state, now);
    recurrence.commitScheduled(state, now);
    return state.quests.find(item => item.recurrenceId === rule.id);
  }
  state.quests.push(created);
  if (draft.commit && plannedDate === game.dateKey(now)) game.commit(state, created, now);
  return created;
}

function timerAction(state, action, now, taskId) {
  game.tick(state, now);
  const timer = state.timer;
  if (action === 'focus' || action === 'rest') {
    const task = action === 'focus' ? state.quests.find(item => item.id === taskId && !item.deletedAt && !item.archivedAt) : null;
    const started = game.start(state, task, action, now);
    if (started) state.mobileBreakReady = false;
    return started;
  }
  if (!timer || timer.shared) return false;
  if (action === 'resume' && timer.started === null) timer.started = now;
  if (action === 'pause' || action === 'end') game.pause(state, now);
  if (action === 'end') { if (timer.mode === 'focus') state.mobileBreakReady = true; state.timer = null; }
  return true;
}

function visibleTasks(state) {
  return state.quests.filter(task => !task.archivedAt && !task.deletedAt && !task.recurrenceHidden);
}

function remainingMs(timer, now) {
  return Math.max(0, timer.remaining - game.elapsed(timer, now));
}

module.exports = { game, makeId, maintain, readWorkspace, writeWorkspace, saveTask, timerAction, visibleTasks, remainingMs };
