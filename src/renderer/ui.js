'use strict';

const STORAGE = 'wayfarer-v1';
const $ = selector => document.querySelector(selector);
const id = () => crypto.randomUUID();
const names = { camp: 'Overview', quests: 'Tasks', journal: 'Journal', habits: 'Habit tracker', history: 'Reports', notifications: 'Notifications', 'clock-tools': 'Clock', settings: 'Settings' };
const icons = { Body: '✦', Mind: '◈', Craft: '⚒', Spirit: '☾', Bonds: '∞', Home: '⌂' };
let state = initialState();
let page = 'camp';
let journalDay = dateKey(Date.now());
let chosen = null;
let dataGeneration = 0;
const themes = {
  porcelain: 'Porcelain Blue',
  slate: 'Slate & Ember',
  ocean: 'Forest Ink',
  mist: 'Morning Moss',
  'warm-paper': 'Warm Paper',
  graphite: 'Graphite',
  'plum-smoke': 'Plum Smoke',
  'editor-dark': 'Editor Dark',
  'studio-white': 'Studio White',
  'studio-black': 'Studio Black'
};
const fullscreenThemes = {
  workspace: 'Plain', background: 'Custom Background', dial: 'Analog Dial', flip: 'Flip Clock'
};
const activeFullscreenTheme = () => Object.hasOwn(fullscreenThemes, state.settings.fullscreenTheme)
  ? state.settings.fullscreenTheme : 'workspace';
const fullscreenBackground = () => {
  const image = state.settings.fullscreenBackground;
  return typeof image === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image) ? image : '';
};

let lastRenderedPage = null;
const fonts = {
  montserrat: ['Montserrat', 'Structured'],
  poppins: ['Poppins', 'Rounded'],
  inter: ['Inter', 'Crisp'],
  'dm-sans': ['DM Sans', 'Soft and minimal'],
  manrope: ['Manrope'],
  'source-sans-3': ['Source Sans 3'],
  'plus-jakarta-sans': ['Plus Jakarta Sans'],
  'instrument-sans': ['Instrument Sans'],
  'atkinson-next': ['Atkinson Hyperlegible Next']
};
const activeFont = () => Object.hasOwn(fonts, state.settings.font) ? state.settings.font : 'montserrat';
const activeTheme = () => Object.hasOwn(themes, state.settings.theme) ? state.settings.theme : 'porcelain';
let noticeTimer;
let scheduleUndo = null;
let restoringBackup = false;
let lastHabitCalendarDay = dateKey(Date.now());
let submitDialog;
let afterDialogSave;
let taskSaveNotice;

function notify(message) {
  window.wayfarerReact.text($('#notice'), message);
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { window.wayfarerReact.text($('#notice'), ''); }, 5000);
}

let progressPath = '';
try {
  const result = window.wayfarerProgress.load();
  progressPath = result.path;
  if (result.error) throw new Error(result.error);
  if (result.state) {
    state = result.state;
    if (result.recovered) notify('Wayfarer opened the backup save.');
  } else {
    const saved = localStorage.getItem(STORAGE);
    if (saved) {
      state = JSON.parse(saved);
      if (!window.wayfarerProgress.save(state)) throw new Error('Could not migrate saved progress.');
      notify('Your previous Wayfarer progress was carried forward.');
    }
  }
  enableProductivity(state);
} catch {
  notify('Your saved workspace could not be opened. The save files were left intact.');
  $('#view').textContent = 'Could not open your progress. Check your save at ' + progressPath;
  document.querySelectorAll('button').forEach(button => { button.disabled = true; });
  throw new Error('Saved workspace could not be opened');
}

let manualPopup = false;
let popupVisible = false;
let soundExpanded = false;
let pendingBreak;
const breakOffer = () => !state.timer && pendingBreak?.workspace === state ? pendingBreak : null;

function startOverviewTimer(quest, mode, now) {
  if (!start(state, quest, mode, now)) return false;
  pendingBreak = null;
  return true;
}

function syncPopup(reopen = false) {
  const timer = state.timer;
  const offer = breakOffer();
  const current = timer ?? (offer ? { mode: 'rest', started: null, remaining: state.settings.rest * MINUTE,
    created: offer.created, breakReady: true } : null);
  window.wayfarerWindow.trayState({
    timer: current ? { started: current.started, remaining: current.remaining, created: current.created, breakReady: Boolean(offer) } : null,
    unread: (state.notifications ?? []).filter(entry => !entry.read).length,
    keepInTray: state.settings.keepInTray !== false
  });
  if (!current) manualPopup = false;
  if (reopen && current) manualPopup = true;
  $('#open-popout').hidden = !current;
  if (!current || (state.settings.floatingTimer === false && !manualPopup)) {
    window.wayfarerTimer.update(null);
    return;
  }
  const duration = current.duration ?? Math.max(current.remaining, state.settings[current.mode] * MINUTE);
  window.wayfarerTimer.update({ ...current, duration, theme: activeTheme(), font: activeFont() }, reopen);
}

function updateRankPanel() {
  const xp = xpTotal(state), tier = tierOf(xp);
  window.wayfarerReact.render($('#sidebar-progress'), `<span class="eyebrow">Tier ${tier.index+1} of ${productivityTiers.length}</span><strong>${tier.name}</strong><small>${xp.toLocaleString()} XP</small>`);
}
function tierPanel() {
  const xp = xpTotal(state), tier = tierOf(xp);
  return `<article class="card stack tier-panel">
    <div class="row between tier-panel-heading">
      <div class="tier-identity"><span class="tier-medallion" aria-hidden="true">${tier.index + 1}</span>
        <div><span class="eyebrow">Your progress · Tier ${tier.index + 1}</span><h2>${tier.name}</h2></div></div>
      <div class="tier-balance"><strong>${xp.toLocaleString()} XP</strong>
        <span class="muted small">${tier.next ? tier.remaining + ' XP to ' + tier.next.name : 'Highest tier'}</span></div>
    </div>
    <progress value="${tier.progress}" max="100" aria-label="Progress to next tier"></progress>
    <details class="tier-disclosure"><summary>XP rules</summary>
      <ul class="xp-rules muted small">
        <li>Finish a task: +20 XP. Finish below its focus estimate with time logged: +5 bonus.</li>
        <li>Finish every committed task by cutoff: +10 XP. Miss a committed task: −10 XP each.</li>
        <li>Check in on a habit: +5 XP. Miss an eligible day: −5 XP.</li>
        <li>Corrections update the original award. Penalties can lower your rank. XP stops at zero.</li>
      </ul>
    </details></article>`;
}

let mutedFocusTimer = null;
const isFocusSoundMuted = () => mutedFocusTimer !== null && state.timer?.created === mutedFocusTimer;

function syncFocusAudio() {
  const allowed = ['noise','music','rain','forest','sea','temple'];
  const mode = allowed.includes(state.settings.focusSound) ? state.settings.focusSound : 'off';
  const volume = state.settings.focusVolume ?? .3;
  focusAudio.sync(mode, volume, Boolean(state.timer?.mode === 'focus' && state.timer.started !== null && !isFocusSoundMuted()));
}

function updateAudioStatus() {
  const active = state.timer?.mode === 'focus' && state.timer.started !== null;
  const selected = state.settings.focusSound && state.settings.focusSound !== 'off';
  const sound = $('#fullscreen-sound');
  sound.disabled = !selected || !active;
  sound.title = !selected ? 'Choose a sound on Overview' : !active ? 'Sound plays during an active focus session' : '';
  const playing = focusAudio.isPlaying || focusAudio.pending;
  const label = playing ? 'Mute sound' : 'Play sound';
  if (sound.getAttribute('aria-label') !== label) sound.setAttribute('aria-label', label);
  sound.toggleAttribute('data-playing', playing);
  if (selected && active) sound.title = label;
  const status = $('#focus-sound-status');
  if (!status) return;
  const message = focusAudio.error || (focusAudio.isPlaying ? 'Playing on this device' :
    selected && active ? (isFocusSoundMuted() ? 'Muted for this session' : 'Press Play sound to enable audio') :
    state.timer?.mode === 'focus' ? 'Sound follows the focus timer' : 'Sound starts with your next focus session');
  if (status.textContent !== message) status.textContent = message;
  $('#play-focus-sound').hidden = !selected || !active || focusAudio.isPlaying;
}

function focusAudioControls() {
  const mode = state.settings.focusSound ?? 'off';
  const volume = Math.round((state.settings.focusVolume ?? .3) * 100);
  return `<div class="focus-audio"><div class="focus-audio-fields">
    <label>Focus sound<select id="focus-sound">
      ${[['off', 'Off'], ['noise', 'White noise'], ['music', 'Meditation music'], ['rain','Rain'], ['forest','Forest'], ['sea','Seaside'], ['temple','Wind chimes']].map(([value, label]) =>
        `<option value="${value}" ${mode === value ? 'selected' : ''}>${label}</option>`).join('')}
    </select></label>
    <label>Volume <span id="focus-volume-label">${volume}%</span><input id="focus-volume" type="range" min="0" max="100" value="${volume}" aria-label="Focus sound volume"></label>
    </div><div class="row between"><span id="focus-sound-status" class="muted small"></span>
      <button type="button" id="play-focus-sound" data-action="play-focus-sound" hidden>Play sound</button></div></div>`;
}

function save() {
  if (restoringBackup) return false;
  if (window.wayfarerCloudAccount) {
    try { captureWorkspaceSync(state, id); }
    catch (error) { if (state.cloudWorkspaceSync) state.cloudWorkspaceSync.error = error.message; }
  }
  enableProductivity(state);
  updateRankPanel();
  syncFocusAudio();
  updateAudioStatus();
  syncPopup();
  const saved = window.wayfarerProgress.save(state);
  if (!saved) {
    notify('Wayfarer could not save your latest changes. Check the Progress folder and available storage.');
  }
  if (saved) window.dispatchEvent(new Event('wayfarer-state-saved'));
  return saved;
}
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const byId = (items, key) => items.find(item => item.id === key);
const minutes = ms => ms < MINUTE && ms > 0 ? '<1 min' : Math.floor(ms / MINUTE) + ' min';
const safeMinutes = ms => escapeHtml(minutes(ms));
const dayLabel = date => new Date(date + 'T12:00:00').toLocaleDateString(undefined, {
  weekday: 'long', month: 'long', day: 'numeric'
});
const timeFormat12 = () => state.settings.timeFormat === '12';
function appTimeFormatter(options = {}) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', ...options,
    hourCycle: timeFormat12() ? 'h12' : 'h23' });
}
function appMinuteLabel(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = String(minutes % 60).padStart(2, '0');
  return timeFormat12() ? (hour % 12 || 12) + ':' + minute + (hour < 12 || hour === 24 ? ' AM' : ' PM') :
    String(hour).padStart(2, '0') + ':' + minute;
}
function appTimeInput(name, value, attributes = '') {
  const [hour, minute] = value.split(':').map(Number);
  const pattern = timeFormat12() ? '(0?[1-9]|1[0-2]):[0-5][0-9] [AaPp][Mm]' : '(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]';
  const example = timeFormat12() ? '3:30 PM' : '15:30';
  return `<input type="text" name="${name}" value="${appMinuteLabel(hour * 60 + minute)}" pattern="${pattern}"
    title="Use the format ${example}" placeholder="${example}" required ${attributes}>`;
}
function readAppTime(value) {
  const [clock, period] = value.trim().toUpperCase().split(/\s+/);
  if (!period) return clock;
  const [hour, minute] = clock.split(':').map(Number);
  return String(hour % 12 + (period === 'PM' ? 12 : 0)).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
}
const dueLabel = time => appTimeFormatter({ weekday: 'short' }).format(time);
const button = (action, label, key = '', primary = false) =>
  `<button type="button" data-action="${action}" data-id="${escapeHtml(key)}"${primary ? ' class="primary"' : ''}>${label}</button>`;
const heading = (tag, title, text) => `<div class="page-title"><span class="eyebrow">${tag}</span><h1>${title}</h1><p class="muted">${text}</p></div>`;

function questRow(quest, today, now, onBoard = false, showRecurring = onBoard && chosenQuestView() === 'kanban', compact = false) {
  const project = byId(state.projects, quest.project);
  const committed = today.includes(quest.id);
  const details = compact ? button('quest-details', '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="2" width="9" height="12" rx="1.5"/><path d="M6 6h4M6 8.5h4M6 11h2.5"/></svg><span class="visually-hidden">Details</span>', quest.id) : button('quest-details', '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="2" width="9" height="12" rx="1.5"/><path d="M6 6h4M6 8.5h4M6 11h2.5"/></svg> Details', quest.id);
  const focus = quest.completed ? '' : button('focus', 'Focus', quest.id);
  const done = quest.completed ? '' : button('complete', 'Mark done', quest.id);
  const secondary = quest.completed ? button('delete-completion', 'Delete', quest.id) :
    (committed || onBoard ? '' : button('commit', 'Add to Today', quest.id));
  return `<div class="quest task-card-content" data-task-entry="${escapeHtml(quest.id)}">
    <div class="quest-info">
      <div class="quest-title">${quest.completed ? '✓ ' : ''}${escapeHtml(quest.title)}</div>
      ${(!compact || onBoard && chosenQuestView() !== 'kanban') && quest.description ? `<p class="quest-description">${escapeHtml(quest.description)}</p>` : ''}
      <div class="task-card-meta">${project ? escapeHtml(project.name) + ' · ' : ''}${safeMinutes(activeFocus(state, quest, now))} / ${quest.target} min ${showRecurring ? recurringTaskBadge(quest) : ''}</div>
    </div>
    <div class="task-card-actions">
      ${compact ? details + focus + done + secondary : `
        ${quest.completed ? '' : `<div class="task-card-main-actions">${focus}${done}</div>`}
        <div class="task-card-secondary-actions">${details}${secondary}</div>`}
    </div>
  </div>`;
}

function questList(tasks, today, now, empty, showRecurring = false, compact = false) {
  return tasks.length ? '<div class="list">' + tasks.map(quest => questRow(quest, today, now, false, showRecurring, compact)).join('') + '</div>'
    : `<p class="muted">${empty}</p>`;
}

function timerCard(next) {
  const ready = Boolean(breakOffer());
  const timer = state.timer;
  const task = byId(state.quests, timer?.quest) ?? next;
  return `<article class="card timer-card"><div class="eyebrow">${timer?.mode === 'rest' ? 'Rest interval' : ready ? 'Focus complete' : 'Focus timer'}${timer?.shared ? ' · Shared across devices' : ''}</div>
    <div class="timer mono" id="clock"></div><div class="muted">${timer?.mode === 'rest' ? 'Take a breath before your next task.' : ready ? 'Ready for a break?' : escapeHtml(task?.title ?? 'Choose a task to begin.')}</div>
    <div class="actions">${timer
      ? button(timer.started === null ? 'resume' : 'pause', timer.started === null ? 'Resume' : 'Pause', '', true) + button('stop', 'End session')
      : (ready ? button('rest', 'Start break', '', true) + (next ? button('focus', 'Start focus', next.id) : button('new', 'Add a task')) : (next ? button('focus', 'Start focus', next.id, true) : button('new', 'Add a task', '', true)) + button('rest', 'Take a break'))}
      ${button('fullscreen-focus', 'Full screen')}
    </div><div class="timer-sound">
      <button type="button" class="timer-sound-toggle" data-action="toggle-focus-sound" aria-expanded="${soundExpanded}" aria-controls="timer-sound-panel">Sound <span class="timer-sound-chevron" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="m3 4.5 3 3 3-3"/></svg></span></button>
      <div id="timer-sound-panel" class="timer-sound-panel" ${soundExpanded ? '' : 'inert'}>
        <div class="timer-sound-panel-inner">${focusAudioControls()}</div>
      </div>
    </div></article>`;
}

function dayStats(key) {
  const startTime = +new Date(key + 'T00:00:00');
  const end = new Date(startTime);
  end.setDate(end.getDate() + 1);
  const focused = state.sessions.reduce((sum, session) => session.mode !== 'focus' ? sum :
    sum + Math.max(0, Math.min(+end, session.start + session.duration) - Math.max(startTime, session.start)), 0);
  const completed = state.quests.filter(quest => !quest.deletedAt && quest.completed && dateKey(quest.completed) === key);
  return { focused, completed };
}

function personalPerformance(now) {
  const through = dateKey(now);
  const from = dateKey(advanceDay(dayStart(through), -6));
  const start = +dayStart(from);
  const inRange = time => time >= start && time <= now;
  const focus = focusReport(state.sessions, state.quests, from, through);
  const completed = state.quests.filter(task => !task.deletedAt && inRange(task.completed)).length;
  const checkIns = Object.values(state.habitMonths ?? {}).flat().reduce((count, habit) =>
    count + Object.entries(habit.checked ?? {}).filter(([date, checked]) =>
      checked && date >= from && date <= through).length, 0);
  const xp = state.ledger.filter(entry => inRange(entry.at));
  const earned = xp.reduce((sum, entry) => sum + Math.max(0, entry.amount), 0);
  const deducted = xp.reduce((sum, entry) => sum + Math.max(0, -entry.amount), 0);
  const net = earned - deducted;
  const metrics = [
    ['Focus time', durationLabel(focus.total), focus.intervals + ' logged intervals'],
    ['Tasks finished', completed, 'Completed in this period'],
    ['Habit check-ins', checkIns, 'Recorded checkmarks'],
    ['Net XP activity', (net > 0 ? '+' : '') + net, earned + ' earned · ' + deducted + ' deducted']
  ];
  return `<section class="card stack personal-performance" aria-labelledby="performance-heading">
    <div class="row between performance-heading"><div><span class="eyebrow">Last 7 days</span>
      <h2 id="performance-heading">Personal performance</h2></div>
      <span class="performance-period">${escapeHtml(from)} to ${escapeHtml(through)}</span></div>
    <dl class="performance-metrics">${metrics.map(([label, value, detail]) => `
      <div><dt>${label}</dt><dd>${value}</dd><small class="muted">${detail}</small></div>`).join('')}</dl>
    <div class="performance-trend"><h3>Daily focus time</h3>
      ${focus.total ? activityChart(focus) : '<p class="muted small">Logged focus sessions will appear here.</p>'}
      <div class="performance-days">${focus.buckets.map(bucket => `
        <div><span>${new Date(bucket.start).toLocaleDateString(undefined, { weekday: 'short' })}</span>
        <strong>${durationLabel(bucket.duration)}</strong></div>`).join('')}</div></div>
  </section>`;
}

function dashboardProjects(today, now) {
  const groups = new Map(state.projects.map(project => [project.id, []]));
  const unassigned = [];
  const projectByTask = new Map(state.quests.map(task => [task.id, task.project]));
  const focusByProject = new Map();
  for (const session of state.sessions) {
    if (session.mode !== 'focus') continue;
    const project = Object.hasOwn(session, 'project') ? session.project : projectByTask.get(session.quest);
    const key = groups.has(project) ? project : null;
    focusByProject.set(key, (focusByProject.get(key) ?? 0) + session.duration);
  }

  for (const task of state.quests) {
    if (!task.deletedAt && !task.archivedAt && !task.recurrenceHidden) {
      (groups.get(task.project) ?? unassigned).push(task);
    }
  }

  const todayIds = today.map(task => task.id);
  const projectList = (name, tasks, project) => {
    const visible = collapseRecurringTasks(tasks, dayInfo(state, now).key, todayIds, state.timer?.quest);
    const ordered = visible.sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed)));
    const completed = visible.filter(task => task.completed).length;
    return `<section class="project-group">
      <div class="row between project-group-heading">
        <div><div class="project-heading-line"><h3>${escapeHtml(name)}</h3>${project?.pinned ? '<span class="muted small">Pinned</span>' : ''}
          <span class="project-focus-total">${durationLabel(focusByProject.get(project?.id ?? null) ?? 0)} focus</span></div><span class="muted small">${visible.length - completed} open · ${completed} completed</span></div>
        ${project ? `<div class="actions">${button('project-pin', project.pinned ? 'Unpin' : 'Pin', project.id)}${button('project-edit', 'Rename', project.id)}${button('project-task', 'Add task', project.id)}</div>` : ''}
      </div>
      ${ordered.length ? `<div class="project-tasks">${questList(ordered, todayIds, now, '', true, true)}</div>` : '<p class="muted small">No tasks in this project yet.</p>'}
    </section>`;
  };
  return `<section class="card stack dashboard-projects" aria-labelledby="projects-heading">
    <div class="row between"><div><span class="eyebrow">Organize your work</span><h2 id="projects-heading">Projects</h2></div>
      ${button('project-edit', 'Add project', '', true)}</div>
    ${state.projects.length ? [...state.projects].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))).map(project => projectList(project.name, groups.get(project.id), project)).join('') :
      '<p class="muted">Add a project to group related tasks. Use task details to assign existing tasks.</p>'}
    ${unassigned.length ? projectList('Unassigned tasks', unassigned) : ''}
  </section>`;
}

function todayCommitments(date) {
  return (state.days[date]?.quests ?? []).map(key => byId(state.quests, key))
    .filter(task => task && !task.archivedAt && !task.deletedAt);
}

function overviewPlanTasks(date, committedTasks) {
  const committed = new Set(committedTasks.map(task => task.id));
  const scheduled = state.quests.filter(task => task.recurrenceId && task.plannedDate === date &&
    !committed.has(task.id) && !task.deletedAt && !task.archivedAt && !task.recurrenceHidden);
  return [...committedTasks, ...scheduled];
}

function camp(day, today, now) {
  const committedIds = today.map(task => task.id);
  const plan = overviewPlanTasks(day.key, today);
  const next = plan.find(task => task.id === chosen && !task.completed) ?? plan.find(task => !task.completed) ?? state.quests.find(task => !task.completed && !task.deletedAt && !task.archivedAt && !task.recurrenceHidden && (!task.recurrenceId || task.plannedDate <= day.key));
  const { focused, completed } = dayStats(dateKey(now));
  const pending = plan.filter(task => !task.completed);
  const month = dateKey(now).slice(0,7);
  const habits = state.habitMonths?.[month] ?? [];
  const checked = habits.filter(habit => habit.checked?.[dateKey(now)]).length;
  return `<div class="overview-first-screen"><header class="page-title overview-heading">
    <span class="eyebrow">${escapeHtml(dayLabel(day.key))}</span><h1>Today</h1>
  </header>
    <div class="overview-work overview-bento">
      <section class="overview-focus">${timerCard(next)}</section>
      <article class="card overview-stat overview-completed">
        <span class="eyebrow">Completed today</span><strong>${completed.length}</strong>
        <span class="muted small">Tasks finished</span>
      </article>
      <section class="overview-rank">${tierPanel()}</section>
      <article class="card overview-plan">
        <div class="row between"><div><span class="eyebrow">Today's plan</span>
          <h2>${pending.length ? pending.length + (pending.length === 1 ? ' task remaining' : ' tasks remaining') : 'Plan your day'}</h2></div>
          ${button('goto-quests','View tasks')}</div>
        ${questList(plan, committedIds, now, 'Add a task to Today to start planning.', true, true)}
      </article>
      <article class="card overview-stat overview-logged">
        <span class="eyebrow">Focus today</span><strong>${safeMinutes(focused)}</strong>
        <span class="muted small">Logged focus time</span>
      </article>
      <article class="card overview-stat overview-habits">
        <span class="eyebrow">Habits today</span><strong>${checked}<small> / ${habits.length}</small></strong>
        <span class="muted small">Daily check-ins</span>
      </article>
    </div>
    </div>
    ${dashboardInsights(now, 'overview')}
    ${personalPerformance(now)}
    ${dashboardProjects(today, now)}`;
}

function journal() {
  return journalWorkspace();
}

const historyRowHeight = 60;
const historyBatchSize = 5;
const historyWindowSize = 20;
const historySources = new Map();

function historySection(key, title, entries, renderEntry, empty, rowHeight = historyRowHeight) {
  historySources.set(key, { entries, renderEntry, rowHeight });
  return `<article class="card stack" data-history="${key}">
    <h2 id="history-${key}-title">${title}</h2>
    ${entries.length ? `<div class="history-scroll" data-history-scroll="${key}" tabindex="0"
      role="region" aria-labelledby="history-${key}-title">
      <div data-history-before aria-hidden="true"></div>
      <div data-history-rows role="list"></div>
      <div data-history-after aria-hidden="true"></div>
    </div>` : `<p class="muted">${empty}</p>`}
  </article>`;
}

function renderHistoryRows(panel, scrollTop = panel.scrollTop) {
  const { entries, renderEntry, rowHeight } = historySources.get(panel.dataset.historyScroll);
  const first = Math.max(0, Math.floor(scrollTop / (rowHeight * historyBatchSize)) * historyBatchSize - historyBatchSize);
  if (panel.dataset.firstRow === String(first)) return;
  const end = Math.min(entries.length, first + historyWindowSize);
  panel.dataset.firstRow = first;
  panel.querySelector('[data-history-before]').style.height = first * rowHeight + 'px';
  panel.querySelector('[data-history-after]').style.height = (entries.length - end) * rowHeight + 'px';
  window.wayfarerReact.render(panel.querySelector('[data-history-rows]'), entries.slice(first, end).map((entry, index) => `
    <div class="quest row between history-entry" role="listitem" aria-posinset="${first + index + 1}"
      aria-setsize="${entries.length}">${renderEntry(entry)}</div>`).join(''));
}

boardView.addEventListener('scroll', event => {
  if (event.target.matches?.('[data-history-scroll]')) renderHistoryRows(event.target);
}, { capture: true, passive: true });

function history() {
  const { from, through, project } = selectedReportRange();
  const first = +dayStart(from), last = +dayStart(metricDate(through, 1));
  const projectByTask = new Map(state.quests.map(task => [task.id, task.project]));
  const xp = state.ledger.filter(entry => entry.at >= first && entry.at < last &&
    (!project || (entry.project ?? projectByTask.get(entry.questId)) === project)).sort((a, b) => b.at - a.at);
  const sessions = state.sessions.filter(session => from <= through && session.start < last && session.start + session.duration > first &&
    (!project || (Object.hasOwn(session, 'project') ? session.project : projectByTask.get(session.quest)) === project))
    .sort((a, b) => b.start - a.start);
  const tasks = new Map(state.quests.map(task => [task.id, task.title]));
  return historySection('xp', 'XP history', xp, entry => `
    <div><span class="history-label" title="${escapeHtml(entry.label)}">${escapeHtml(entry.label)}</span><div class="muted small">${escapeHtml(dueLabel(entry.at))}</div></div>
    <strong class="${entry.amount < 0 ? 'bad' : 'gold'}">${entry.amount > 0 ? '+' : ''}${escapeHtml(entry.amount)} XP</strong>`,
  'Completed tasks and habit check-ins will appear here.') +
    historySection('sessions', 'Recent sessions', sessions, session => {
      const title = session.mode === 'rest' ? 'Break' : tasks.get(session.quest) ?? 'Archived task';
      return `<div><span class="report-task-name history-label" title="${escapeHtml(title)}">${escapeHtml(title)}</span>
      <div class="muted small">${escapeHtml(dueLabel(session.start))}</div></div>
      <span class="report-task-duration">${safeMinutes(session.duration)}</span>`;
    }, 'Your focus sessions will appear here.');
}

function settings() {
  return heading('Preferences', 'Settings', '') + `<div class="settings-sections">
    ${window.wayfarerCloudAccount ? cloudAccountPanel() : ''}
    <section class="card settings-section" aria-labelledby="general-settings-heading">
      <h2 id="general-settings-heading">General</h2>
      <form id="settings-form">
        <div class="settings-general-layout">
          <fieldset class="settings-fieldset">
            <legend>Time and focus</legend>
            <label>Time format<select name="timeFormat"><option value="24" ${!timeFormat12() ? 'selected' : ''}>24-hour (15:30)</option>
              <option value="12" ${timeFormat12() ? 'selected' : ''}>12-hour (3:30 PM)</option></select></label>
            <div class="settings-timer-fields">
              <label>Focus minutes<input type="number" name="focus" min="1" max="120" required value="${state.settings.focus}"></label>
              <label>Break minutes<input type="number" name="rest" min="1" max="60" required value="${state.settings.rest}"></label>
            </div>
            <div class="settings-cutoff">
              <label>Daily task cutoff${appTimeInput('cutoff', state.settings.cutoff, 'aria-describedby="cutoff-help"')}</label>
              <p id="cutoff-help" class="muted small">New commitments go to the next day after this time.</p>
            </div>
          </fieldset>
          <fieldset class="settings-fieldset">
            <legend>Window and startup</legend>
            <label class="toggle"><input type="checkbox" name="floatingTimer" ${state.settings.floatingTimer !== false ? 'checked' : ''}> Show timer over other apps</label>
            <label class="toggle"><input type="checkbox" name="keepInTray" ${state.settings.keepInTray !== false ? 'checked' : ''}> Close to system tray</label>
            <label class="toggle"><input type="checkbox" name="startInTray" ${state.settings.startInTray ? 'checked' : ''}> Start in tray at Windows sign-in</label>
          </fieldset>
          <fieldset class="settings-fieldset">
            <legend>Notifications</legend>
            <label class="toggle"><input type="checkbox" name="timerAlerts" ${state.settings.timerAlerts !== false ? 'checked' : ''}> Windows alerts when a timer ends</label>
            <div class="settings-option">
              <label class="toggle"><input type="checkbox" name="timerChime" ${state.settings.timerChime !== false ? 'checked' : ''} aria-describedby="timer-bell-help"> Play Wayfarer’s notification bell</label>
              <div class="alarm-sound-row"><label>Notification bell<select name="notificationBell">${Object.entries(notificationBellSounds).map(([key, label]) =>
                `<option value="${key}" ${state.settings.notificationBell === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
                <button type="button" data-action="preview-notification-bell">Preview</button></div>
              <p id="timer-bell-help" class="muted small">Plays during Windows Do Not Disturb.</p>
            </div>
          </fieldset>
          <fieldset class="settings-fieldset">
            <legend>Task reminders</legend>
            <div class="settings-reminder">
              <div class="settings-option">
                <label class="toggle"><input type="checkbox" name="dailyReminder" ${state.settings.dailyReminder ? 'checked' : ''} aria-describedby="task-reminder-help"> Daily task reminder</label>
                <p id="task-reminder-help" class="muted small">Reminds you about unfinished tasks while Wayfarer is running.</p>
              </div>
              <label>Reminder time${appTimeInput('reminderTime', state.settings.reminderTime ?? '09:00')}</label>
            </div>
            <label>Minutes before a task’s @time<input type="number" name="taskReminderLead" min="1" max="1440" required value="${state.settings.taskReminderLead ?? 10}"></label>
          </fieldset>
        </div>
        <div class="actions settings-save"><button class="primary" type="submit">Save settings</button></div>
      </form>
    </section>
    <section class="card settings-section" aria-labelledby="appearance-heading">
      <h2 id="appearance-heading">Appearance</h2>
      <div class="settings-group"><h3>Color theme</h3>
        <div class="theme-options settings-choices theme-picker" role="group" aria-label="Color theme">${Object.entries(themes).map(([key, label]) =>
          `<button type="button" class="theme-option" data-action="theme" data-id="${key}" aria-pressed="${activeTheme() === key}">
            <span class="theme-sample ${key}" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="theme-caption"><strong>${label}</strong></span>
          </button>`).join('')}</div>
      </div>
      <div class="settings-group row between settings-row">
        <h3><label for="interface-font">Interface font</label></h3>
        <select id="interface-font">${Object.entries(fonts).map(([key, [name]]) =>
          `<option value="${key}" ${activeFont() === key ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}</select>
      </div>
      <div class="settings-group row between settings-row">
        <h3><label for="fullscreen-theme">Full-screen timer style</label></h3>
        <select id="fullscreen-theme">${Object.entries(fullscreenThemes).map(([key, name]) =>
          `<option value="${key}" ${activeFullscreenTheme() === key ? 'selected' : ''}>${name}</option>`).join('')}</select>
      </div>
      <div class="settings-group fullscreen-background-setting" ${activeFullscreenTheme() === 'background' ? '' : 'hidden'}>
        <img class="fullscreen-background-preview" alt="Saved background preview" ${fullscreenBackground() ? `src="${fullscreenBackground()}"` : 'hidden'}>
        <div class="fullscreen-background-copy"><h3>Background image</h3><span class="muted small" data-background-status role="status">${fullscreenBackground() ? 'Image saved' : 'No image saved'}</span></div>
        <div class="actions"><label class="fullscreen-file-button"><span data-background-picker>${fullscreenBackground() ? 'Change image' : 'Choose image'}</span><input id="fullscreen-background-file" class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp"></label>
        <button type="button" data-action="fullscreen-background-clear" ${fullscreenBackground() ? '' : 'hidden'}>Remove image</button></div>
      </div>
    </section>
    <section class="card settings-section" aria-labelledby="data-heading">
      <h2 id="data-heading">Data</h2>
      ${backupControls()}
      <div class="settings-group row between settings-row">
        <div><h3>Save location</h3><p class="settings-path muted small">${escapeHtml(progressPath)}</p></div>
        ${button('save-folder', 'Open save folder')}
      </div>
      <div class="settings-group row between settings-row settings-danger">
        <div><h3>Clear all data</h3><p class="muted small">Permanently deletes your workspace, preferences, and local backups.</p></div>
        ${button('clear-all-data', 'Clear all data')}
      </div>
    </section>
  </div>`;
}


function drawFullscreenClock(display, remaining, duration) {
  const clock = $('#fullscreen-clock');
  const mode = activeFullscreenTheme();
  if (mode === 'flip') {
    if (clock.textContent.length !== display.length || !clock.firstElementChild) {
      clock.replaceChildren(...[...display].map(character => {
        const tile = document.createElement('span');
        tile.className = character === ':' ? 'fullscreen-flip-separator' : 'fullscreen-flap';
        tile.textContent = character;
        return tile;
      }));
    } else [...display].forEach((character, index) => {
      const tile = clock.children[index];
      if (tile.textContent === character) return;
      tile.textContent = character;
      if (!reduceMotion.matches) tile.animate([{ transform: 'perspective(300px) rotateX(-65deg)' }, { transform: 'none' }],
        { duration: 240, easing: 'ease-out' });
    });
  } else if (clock.textContent !== display || clock.firstElementChild) clock.textContent = display;
  if (mode === 'dial') {
    const fraction = duration > 0 ? Math.max(0, Math.min(1, remaining / duration)) : 0;
    $('#fullscreen-dial-hand').setAttribute('transform', 'rotate(' + fraction * 360 + ' 100 100)');
    $('#fullscreen-dial-progress').setAttribute('stroke-dasharray', fraction * 100 + ' 100');
  }
}

function updateFullscreenBackgroundPicker() {
  const section = $('.fullscreen-background-setting');
  const image = fullscreenBackground();
  const preview = section.querySelector('.fullscreen-background-preview');
  preview.hidden = !image;
  if (image) preview.src = image;
  else preview.removeAttribute('src');
  section.querySelector('[data-background-status]').textContent = image ? 'Image saved' : 'No image saved';
  section.querySelector('[data-background-picker]').textContent = image ? 'Change image' : 'Choose image';
  section.querySelector('[data-action="fullscreen-background-clear"]').hidden = !image;
}

async function saveFullscreenBackground(file, input) {
  if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 25 * 1024 * 1024) {
    if (file) notify('Choose a PNG, JPEG, or WebP image up to 25 MB.');
    input.value = '';
    return;
  }
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    try { context.drawImage(image, 0, 0, canvas.width, canvas.height); } finally { image.close(); }
    if (!input.isConnected) return;
    const previous = state.settings.fullscreenBackground;
    state.settings.fullscreenBackground = canvas.toDataURL('image/jpeg', .86);
    if (save()) {
      updateFullscreenBackgroundPicker();
      notify('Full-screen background saved.');
    } else state.settings.fullscreenBackground = previous;
  } catch {
    notify('That image could not be opened.');
  } finally {
    input.value = '';
  }
}

function updateClock(now) {
  const clock = $('#clock');
  const fullClock = document.fullscreenElement?.id === 'focus-fullscreen' ? $('#fullscreen-clock') : null;
  if (!clock && !fullClock) return;
  const timer = state.timer;
  const remaining = timer ? timer.remaining - elapsed(timer, now) : state.settings[breakOffer() ? "rest" : "focus"] * MINUTE;
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const display = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  if (clock) clock.textContent = display;
  if (fullClock) drawFullscreenClock(display, remaining, timer?.duration ?? remaining);
}

let activeViewAnimation;

async function transitionView(update) {
  activeViewAnimation?.cancel();
  if (reduceMotion.matches) {
    update();
    return;
  }

  const leaving = boardView.animate([
    { opacity: 1 }, { opacity: .78 }
  ], { duration: 45, easing: 'ease-out', fill: 'forwards' });
  activeViewAnimation = leaving;
  try {
    await leaving.finished;
  } catch {
    return;
  }
  leaving.cancel();
  update();
  activeViewAnimation = boardView.animate([
    { opacity: .78, transform: 'translateY(3px)' },
    { opacity: 1, transform: 'none' }
  ], { duration: 140, easing: 'ease-out' });
}

function render(now = Date.now()) {
  enableProductivity(state);
  updateRankPanel();
  $('#view').dataset.page = page;
  document.documentElement.dataset.theme = activeTheme();
  document.documentElement.dataset.font = activeFont();
  const day = dayInfo(state, now);
  const todayIds = state.days[day.key]?.quests ?? [];
  const today = todayCommitments(day.key);
  window.wayfarerReact.render($('#location'), '<span class="location-parent">Workspace</span><span class="location-divider">/</span><span class="location-current">' + names[page] + '</span>');
  if (lastRenderedPage !== page) {
    window.scrollTo(0, 0);
    lastRenderedPage = page;
  }
  document.querySelectorAll('[data-page]').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
    if (item.dataset.page === page) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  if (page === 'camp') window.wayfarerReact.render($('#view'), camp(day, today, now));
  if (page === 'quests') {
    const previousDate = $('#planner-date')?.value;
    const offset = previousDate === (plannerDate ?? dateKey(now)) ? $('.planner-scroll')?.scrollTop : undefined;
    window.wayfarerReact.render($('#view'), questBoard(todayIds, day, now));
    mountPlanner(offset);
  }
  if (page === 'journal') {
    window.wayfarerReact.render($('#view'), journal());
    const title = $('#journal-page-title');
    title.style.height = 'auto';
    title.style.height = title.scrollHeight + 'px';
  }
  if (page === 'habits') window.wayfarerReact.render($('#view'), habitTracker());
  if (page === 'history') {
    const offsets = new Map([...boardView.querySelectorAll('[data-history-scroll]')].map(panel => [panel.dataset.historyScroll, panel.scrollTop]));
    window.wayfarerReact.render($('#view'), `<div class="reports-layout">
    <section class="reports-focus" aria-label="Focus analytics">${chronicle()}</section>
    <section class="reports-group" aria-labelledby="report-insights-title">
      <h2 id="report-insights-title">Performance insights</h2>${dashboardInsights(now, 'reports')}
    </section>
    <section class="reports-group" aria-labelledby="report-history-title">
      <h2 id="report-history-title">Activity history</h2><div class="report-histories">${history()}</div>
    </section>
  </div>`);
    boardView.querySelectorAll('[data-history-scroll]').forEach(panel => {
      const offset = offsets.get(panel.dataset.historyScroll) ?? 0;
      const total = historySources.get(panel.dataset.historyScroll).entries.length * historyRowHeight;
      const top = Math.max(0, Math.min(offset, total - historyRowHeight * historyBatchSize));
      renderHistoryRows(panel, top);
      panel.scrollTop = top;
    });
  } else historySources.clear();
  mountReportChart();
  if (page === 'settings') window.wayfarerReact.render($('#view'), settings());
  if (page === 'notifications') mountNotificationCentre(now);
  if (page === 'clock-tools') {
    window.wayfarerReact.render($('#view'), clockPage(now));
    paintClockTools(state.clock, now);
  }
  updateNotificationCount();

  updateClock(now);
  updateAudioStatus();
  window.dispatchEvent(new Event('wayfarer-state-saved'));
}

function openDialog(title, fields, label, submit, layout = '', headerAction = '', afterSave = null) {
  const dialog = $('#dialog');
  const previousHeight = dialog.open ? $('#form').getBoundingClientRect().height : 0;
  dialog.dataset.layout = layout;
  submitDialog = submit;
  afterDialogSave = afterSave;
  const heading = `<h2>${title}</h2>`;
  window.wayfarerReact.render($('#form'), `${headerAction ? `<div class="task-dialog-header">${heading}${headerAction}</div>` : heading}${fields}<div class="actions">
  ${label ? `<button class="primary">${label}</button>` : ''}
  ${button('dismiss', label ? 'Cancel' : 'Close')}</div>`);
  if (dialog.open) {
    $('#form [autofocus]')?.focus({ preventScroll: true });
    animateLayoutResize($('#form'), previousHeight);
  } else dialog.showModal();
  const form = $('#form');
  if (form.elements.scheduledTime) {
    form.elements.scheduledTime.dataset.mention = mentionedTaskTime(form.elements.title.value, form.elements.description.value);
    updateTaskTimePreview();
  }
}

const taskDialog = $('#dialog');
const isTaskBackdrop = event => {
  if (taskDialog.dataset.layout !== 'new-task' || event.target !== taskDialog) return false;
  const { left, right, top, bottom } = taskDialog.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
};
let startedOnTaskBackdrop = false;
taskDialog.addEventListener('pointerdown', event => { startedOnTaskBackdrop = isTaskBackdrop(event); });
taskDialog.addEventListener('click', event => {
  if (startedOnTaskBackdrop && isTaskBackdrop(event)) taskDialog.close();
  startedOnTaskBackdrop = false;
});

function taskLayout(content, planning) {
  return `<div class="new-task-grid"><div class="new-task-content">${content}</div><div class="new-task-planning">${planning}</div></div>`;
}

function taskReminderStatus(task, now = Date.now()) {
  const due = taskReminderTime(task);
  if (!Number.isFinite(due)) return '';
  if (task.completed || task.archivedAt || task.deletedAt) return 'Reminder inactive';
  if (task.reminderSentFor === due) return 'Reminder already sent';
  if (due <= now) return 'Reminder time has passed';
  const when = Math.max(now, due - (state.settings.taskReminderLead ?? 10) * 60000);
  return 'Reminder set for ' + appTimeFormatter({ month: 'short', day: 'numeric' }).format(when);
}

function setTaskScheduleTime(task, time, rewrite = true) {
  const previous = task.reminderTime;
  task.reminderTime = time;
  if (previous !== time) delete task.reminderSentFor;
  if (!rewrite) return;
  for (const field of ['title', 'description']) {
    if (!task[field]) continue;
    task[field] = task[field].replace(/(^|\s)@\s*(?:\d{1,2}(?::[0-5]\d)?\s*[ap]m\b|\d{1,2}:[0-5]\d\b)/gi,
      (_, gap) => time ? gap + '@' + time : '').trim();
  }
}

function taskScheduleFields(task = {}) {
  return `<label>Scheduled time <small>Optional</small><input name="scheduledTime" type="time" value="${escapeHtml(task.reminderTime)}"></label>
    <p class="muted small" data-task-time-preview role="status"></p>`;
}

function updateTaskTimePreview(event) {
  const field = event?.target;
  const form = $('#form');
  const time = form.elements.scheduledTime;
  if (!time || (field && field.form !== form)) return;
  if (field?.name === 'title' || field?.name === 'description') {
    const previous = time.dataset.mention ?? '';
    const mention = mentionedTaskTime(form.elements.title.value, form.elements.description.value);
    if (mention !== previous) time.value = mention;
    time.dataset.mention = mention;
  }
  const at = taskReminderTime({ plannedDate: form.elements.plannedDate.value || dateKey(Date.now()), reminderTime: time.value });
  const preview = form.querySelector('[data-task-time-preview]');
  const format = appTimeFormatter({ month: 'short', day: 'numeric' });
  preview.textContent = Number.isFinite(at) ?
    'Scheduled at ' + format.format(at) + (at > Date.now() ?
      ' · Reminder at ' + format.format(Math.max(Date.now(), at - (state.settings.taskReminderLead ?? 10) * 60000)) :
      ' · Reminder time has passed') : '';
}

document.addEventListener('input', updateTaskTimePreview);
document.addEventListener('change', updateTaskTimePreview);

function taskTimeFromForm(data, title, description) {
  const form = $('#form');
  const field = form.elements.scheduledTime;
  const mention = mentionedTaskTime(title, description);
  return mention !== (field.dataset.mention ?? '') ? mention : data.get('scheduledTime') ?? '';
}

function showTaskDetails(quest, statusBadge) {
  const reminder = taskReminderStatus(quest);
  const slot = primaryPlannerBlock(quest);
  const inPlanner = page === 'quests' && chosenQuestView() === 'timeline' && state.settings.timelineMode === 'day';
  const today = dayInfo(state, Date.now()).key;
  const project = byId(state.projects, quest.project);
  return openDialog('Task details', taskLayout(`
    <div><span class="muted small">Task name</span><h3 class="task-detail-title">${escapeHtml(quest.title)}</h3></div>
    <div><span class="muted small">Description</span><p class="task-detail-description">${escapeHtml(quest.description || 'No description')}</p></div>`,
    `<dl class="task-detail-summary">
      <div><dt>Status</dt><dd>${statusBadge}</dd></div>
      ${quest.completed ? `<div><dt>Marked done</dt><dd>${escapeHtml(appTimeFormatter({ year: 'numeric', month: 'short', day: 'numeric' }).format(quest.completed))}</dd></div>` : ''}
      <div><dt>Focus target</dt><dd>${escapeHtml(quest.target)} min</dd></div>
      <div><dt>Project</dt><dd>${escapeHtml(project?.name ?? 'Unassigned')}</dd></div>
      <div><dt>Planned date</dt><dd>${quest.plannedDate ? escapeHtml(dayLabel(quest.plannedDate)) : 'Not scheduled'}</dd></div>
      <div><dt>Scheduled time</dt><dd>${slot ? escapeHtml(appMinuteLabel(slot.start) + '–' + appMinuteLabel(slot.end)) : 'Not scheduled'}</dd></div>
      <div><dt>Reminder time</dt><dd>${escapeHtml(reminder || 'None')}</dd></div>
    </dl>${inPlanner ? `<div class="actions">
      ${!quest.completed && !(state.days[today]?.quests.includes(quest.id)) ? button('planner-commit-details', 'Commit to Today', quest.id) : ''}
      ${!quest.completed && slot ? button('planner-extra-block', 'Add another block', quest.id) : ''}
      ${slot ? button('planner-unschedule', 'Unschedule', quest.id) : ''}</div>` : ''}<div class="actions">${button(quest.completed ? 'delete-completion' : 'delete-task', 'Delete task', quest.id)}</div>`), '', null, 'task-details', `<button type="button" class="task-edit-button" data-action="edit-task-details" data-id="${escapeHtml(quest.id)}">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 10.6 10.7 3a1.5 1.5 0 0 1 2.2 2.2L5.2 13 2 14l1-3.4ZM9.5 4.2l2.2 2.2"/>
      </svg> Edit
    </button>`);
}

function taskTextFields(task = {}) {
  return `<label class="task-name-field">Task name<input name="title" maxlength="100" required autofocus placeholder="What needs doing?" value="${escapeHtml(task.title)}"><small class="muted">Add @3:30pm or @15:30 to the name or description to set a reminder.</small></label>
    <label><span>Description <small>Optional</small></span><textarea name="description" rows="5" maxlength="4000" placeholder="Add notes or a definition of done">${escapeHtml(task.description)}</textarea></label>`;
}

function taskFocusField(target) {
  return `<label>Focus target (min)<input type="number" name="target" min="1" max="1440" required value="${escapeHtml(target)}"></label>`;
}

function taskDateField(date) {
  return `<label><span>Planned date <small>Optional</small></span><input type="date" name="plannedDate" min="1900-01-01" max="9999-12-31" value="${escapeHtml(date)}"></label>`;
}

function swipeViews(outgoing, viewport, direction) {
  if (!outgoing || !viewport || reduceMotion.matches) return;
  const incoming = viewport.firstElementChild;
  outgoing.inert = true;
  outgoing.setAttribute('aria-hidden', 'true');
  outgoing.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
  outgoing.classList.add('task-view-outgoing');
  viewport.classList.add('task-view-swiping');
  viewport.prepend(outgoing);
  const timing = { duration: 320, easing: 'cubic-bezier(.25,.7,.25,1)' };
  const exit = outgoing.animate([{ transform: 'translateX(0)' },
    { transform: `translateX(${-direction * 100}%)` }], timing);
  const enter = incoming.animate([{ transform: `translateX(${direction * 100}%)` },
    { transform: 'translateX(0)' }], timing);
  Promise.allSettled([exit.finished, enter.finished]).then(() => {
    outgoing.remove();
    viewport.classList.remove('task-view-swiping');
  });
}

function animateLayoutResize(element, from) {
  if (!element || !from || reduceMotion.matches) return;
  const to = element.getBoundingClientRect().height;
  if (Math.abs(to - from) < 2) return;
  element.animate([{ height: from + 'px', overflow: 'clip' }, { height: to + 'px', overflow: 'clip' }], {
    duration: 180, easing: 'cubic-bezier(.2,.7,.3,1)'
  });
}

function newQuest(column = 'today', plannedDate = '', projectId = null, repeating = false) {
  const selectedProject = byId(state.projects, projectId);
  const projects = state.projects.map(project => `<option value="${escapeHtml(project.name)}"></option>`).join('');
  openDialog('New task', taskLayout(taskTextFields(), `<div class="task-field-pair">
      ${taskFocusField(state.settings.focus)}
      <label>Board column<select name="commit">${columns.filter(([key]) => key !== 'done').map(([key, label]) =>
        `<option value="${key}" ${column === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    </div>
    <label><span>Project <small>Optional</small></span><input name="project" maxlength="80" list="projects" value="${escapeHtml(selectedProject?.name)}" placeholder="Choose or name a project"><datalist id="projects">${projects}</datalist></label>
    ${taskDateField(plannedDate)}${taskScheduleFields()}
    ${recurrenceFields(repeating ? { cadence: 'daily' } : undefined, true)}`), 'Add task', (data, now) => {
    const title = data.get('title').trim();
    if (!title) return false;
    if (data.get('plannedDate') && !validQuestDate(data.get('plannedDate'))) return false;
    const cadence = data.get('recurrence') || 'once';
    const weekdays = data.getAll('repeatDays').map(Number);
    const interval = Number(data.get('repeatInterval') || 1);
    const startDate = data.get('plannedDate') || dayInfo(state, now).key;
    const endDate = data.get('repeatEnd') || '';
    if (cadence !== 'once') {
      if (cadence === 'custom' && (!weekdays.length || !validRepeatInterval(interval))) { notify('Choose repeat days and an interval from 1 to 8 weeks.'); return false; }
      if (!validQuestDate(startDate) || endDate && (!validQuestDate(endDate) || endDate < startDate)) { notify('Choose a valid repeat date range.'); return false; }
      const base = startDate > dayInfo(state, now).key ? startDate : dayInfo(state, now).key;
      if (!Array.from({length:60}, (_,i) => shiftQuestDay(base,i)).some(date => recurrence.matches({cadence,weekdays,interval,startDate,endDate},date))) { notify('No upcoming repeat days fall within this date range.'); return false; }
    }
    const projectName = data.get('project').trim();
    let project = state.projects.find(item => item.name.toLowerCase() === projectName.toLowerCase());
    if (!project && projectName) {
      project = { id: id(), name: projectName };
      state.projects.push(project);
    }
    const description = data.get('description').trim();
    const reminderTime = taskTimeFromForm(data, title, description);
    const quest = { id: id(), title, description, project: project?.id ?? null, reminderTime,
      target: Number(data.get('target')), plannedDate: data.get('plannedDate') || (reminderTime ? dateKey(now) : ''), focus: 0, completed: null, penance: null };
    setTaskScheduleTime(quest, reminderTime, reminderTime !== mentionedTaskTime(title, description));
    let first = quest;
    if (cadence !== 'once') {
      const rule = { ...quest, id: id(), cadence, weekdays, interval, startDate, endDate, active: true };
      state.recurringQuests ??= []; state.recurringQuests.push(rule);
      recurrence.generate(state, now);
      recurrence.commitScheduled(state, now);
      first = state.quests.find(item => item.recurrenceId === rule.id);
      if (!first) { state.recurringQuests.pop(); notify('No repeat days fall within this date range.'); return false; }
    } else state.quests.push(quest);
    chosen = first.id;
    taskSaveNotice = taskReminderStatus(first, now);
    const destination = data.get('commit');
    if (destination !== 'backlog' && (cadence === 'once' || first.plannedDate === dayInfo(state, now).key)) {
      commit(state, first, now);
      if (destination === 'progress') first.inProgress = true;
    }
    return true;
  }, 'new-task');
}


function updateNotificationCount() {
  const badge = $('#notification-count');
  const count = (state.notifications ?? []).filter(entry => !entry.read).length;
  badge.hidden = !count;
  badge.textContent = count || '';
}

function recordNotification(title, body = '', now = Date.now()) {
  state.notifications = [{ title, body, at: now, read: false }, ...(state.notifications ?? [])].slice(0, 200);
  updateNotificationCount();
  if (page === 'notifications') mountNotificationCentre(now);
}

function mountNotificationCentre(now) {
  const top = boardView.querySelector('[data-history-scroll="notifications"]')?.scrollTop ?? 0;
  window.wayfarerReact.render(boardView, notificationCentre(now));
  const panel = boardView.querySelector('[data-history-scroll="notifications"]');
  if (!panel) return;
  const total = (state.notifications?.length ?? 0) * 96;
  const offset = Math.max(0, Math.min(top, total - 300));
  renderHistoryRows(panel, offset);
  panel.scrollTop = offset;
}

function notificationCentre(now) {
  const entries = state.notifications ?? [];
  const unread = entries.filter(entry => !entry.read).length;
  const lead = (state.settings.taskReminderLead ?? 10) * 60000;
  const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const timeFormat = appTimeFormatter();
  const dateLabel = at => dateKey(at) === dateKey(now) ? 'Today' : dateFormat.format(at);
  const upcoming = state.quests.filter(task => !task.completed && !task.deletedAt && !task.archivedAt && !task.recurrenceHidden)
    .map(task => ({ task, due: taskReminderTime(task) }))
    .filter(({ task, due }) => due > now && task.reminderSentFor !== due)
    .sort((a, b) => a.due - b.due).slice(0, 20);
  return heading('', 'Notification centre', '') + `
    <section class="card notification-list">
      <h2>Upcoming reminders</h2>
      ${upcoming.map(({ task, due }) => {
        const alert = Math.max(now, due - lead);
        return `<div class="notification-item">
          <div><button class="notification-task" type="button" data-action="quest-details" data-id="${escapeHtml(task.id)}">${escapeHtml(task.title)}</button>
          <div class="muted small">Task · ${escapeHtml(dateLabel(due))} at ${escapeHtml(timeFormat.format(due))}</div></div>
          <div class="notification-time"><span class="muted small">Reminder · ${escapeHtml(dateLabel(alert))}</span>
          <time datetime="${new Date(alert).toISOString()}">${escapeHtml(timeFormat.format(alert))}</time></div>
        </div>`;
      }).join('') || '<p class="notification-empty muted">Add an @time to a task name or description to schedule a reminder.</p>'}
    </section>
    ${historySection('notifications', `History${unread ? ` <span class="notification-unread">${unread} unread</span>` : ''}
      ${unread ? button('mark-notifications-read', 'Mark all as read') : ''}`, entries, entry => `<div class="notification-item${entry.read ? '' : ' is-unread'}" title="${escapeHtml(entry.title + (entry.body ? '\n' + entry.body : ''))}">
        <div><strong>${entry.read ? '' : '<i class="notification-dot" role="img" aria-label="Unread"></i>'}${escapeHtml(entry.title)}</strong>
        ${entry.body ? `<div class="muted small">${escapeHtml(entry.body)}</div>` : ''}</div>
        <div class="notification-time"><span class="muted small">${escapeHtml(dateLabel(entry.at))}</span>
        <time datetime="${new Date(entry.at).toISOString()}">${escapeHtml(timeFormat.format(entry.at))}</time></div>
      </div>`, 'Your notifications will appear here.', 96)}`;
}

let lastTimedReminderSecond;
function checkTimedReminders(now) {
  const second = Math.floor(now / 1000);
  if (second === lastTimedReminderSecond) return;
  lastTimedReminderSecond = second;
  const tasks = dueTaskReminders(state.quests, now, state.settings.taskReminderLead ?? 10);
  if (!tasks.length) return;
  const previous = state.notifications;
  for (const task of tasks) {
    task.reminderSentFor = taskReminderTime(task);
    recordNotification('Task reminder', task.title, now);
  }
  if (!save()) {
    state.notifications = previous;
    for (const task of tasks) delete task.reminderSentFor;
    updateNotificationCount();
    if (page === 'notifications') render(now);
    return;
  }
  if (state.settings.timerChime !== false) playTimerBell(state.settings.notificationBell).catch(console.warn);
  for (const task of tasks) window.wayfarerNotifications.show('task', task.title).catch(console.warn);
}

let lastReminderCheck;
let sendingReminder = false;
let reminderScheduleVersion = 0;
async function checkDailyReminder(now) {
  const { dailyReminder, reminderTime = '09:00', lastTaskReminderDay } = state.settings;
  if (sendingReminder || !dailyReminder || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(reminderTime ?? '')) return;
  const date = new Date(now);
  const today = dateKey(now);
  if (lastTaskReminderDay === today) return;
  const minute = date.getHours() * 60 + date.getMinutes();
  const [hours, minutes] = reminderTime.split(':').map(Number);
  if (minute < hours * 60 + minutes) return;
  const check = today + ':' + minute + ':' + reminderTime;
  if (check === lastReminderCheck) return;
  lastReminderCheck = check;
  const day = dayInfo(state, now);
  const count = overviewPlanTasks(day.key, todayCommitments(day.key)).filter(task => !task.completed).length;
  if (!count) return;
  const progress = state;
  const scheduleVersion = reminderScheduleVersion;
  sendingReminder = true;
  try {
    if (await window.wayfarerNotifications.show('plan', count) && state === progress && scheduleVersion === reminderScheduleVersion) {
      state.settings.lastTaskReminderDay = today;
      recordNotification('Daily task reminder', count === 1 ? '1 unfinished task' : count + ' unfinished tasks');
      save();
      if (state.settings.timerChime !== false) playTimerBell(state.settings.notificationBell).catch(console.warn);
    }
  } catch (error) {
    console.warn('Could not send daily task reminder:', error);
  } finally {
    sendingReminder = false;
  }
}

function refresh(now = Date.now()) {
  if (restoringBackup) return;
  const previousTier = tierOf(xpTotal(state)).index;
  const previousTimer = state.timer?.mode;
  const reconciled = recurrence.reconcileElapsed(state, now);
  const repeated = recurrence.generate(state, now);
  const committedRepeats = recurrence.commitScheduled(state, now);

  const habitDateRolled = lastHabitCalendarDay !== dateKey(now);
  lastHabitCalendarDay = dateKey(now);
  if (tick(state, now) || repeated || committedRepeats || habitDateRolled || reconciled) {
    if (previousTimer === 'focus' && !state.timer) pendingBreak = { workspace: state, created: now };
    save();
    if (page !== 'journal' && page !== 'settings') render(now);
    if (previousTimer && !state.timer) {
      recordNotification(previousTimer === 'focus' ? 'Focus session complete' : 'Break complete');
      save();
      if (state.settings.timerChime !== false) playTimerBell(state.settings.notificationBell).catch(console.warn);
      if (state.settings.timerAlerts !== false) window.wayfarerNotifications.show(previousTimer).catch(console.warn);
    }
    const currentTier = tierOf(xpTotal(state));
    if (currentTier.index !== previousTier) notify((currentTier.index > previousTier ? 'Promoted to ' : 'Tier updated: ') + currentTier.name);
    else if (previousTimer && !state.timer) notify(previousTimer === 'focus' ? 'Focus interval logged. Take a break or begin another interval.' : 'Break complete.');
  }
  checkDailyReminder(now);
  if (migratePlannerMentions()) save();
  checkTimedReminders(now);
  if (page === 'quests' && state.settings.timelineMode === 'day' && chosenQuestView() === 'timeline') updatePlannerNow(now);
  updateClockTools(now);
  updateClock(now);
  updateAudioStatus();
}

document.addEventListener('click', event => {
  if (restoringBackup) return;
  const control = event.target.closest('button');
  if (!control) return;
  const now = Date.now();
  refresh(now);
  if (control.dataset.page) {
    const next = control.dataset.page;
    if (next === page) {
      activeViewAnimation?.cancel();
      return;
    }
    transitionView(() => {
      page = next;
      if (page === 'journal') { journalDay = dateKey(Date.now()); journalMonth = null; }
      render();
    });
    return;
  }
  const action = control.dataset.action;
  const key = control.dataset.id;
  if (action === 'planner-commit-details') {
    const quest = byId(state.quests, key);
    if (!quest || quest.completed) return;
    if (applyQuestStatus(quest, 'today', now) && save()) {
      render(now);
      showTaskDetails(quest, questStatusBadge(quest, state.days[dayInfo(state, now).key]?.quests ?? []));
    }
    return;
  }
  if (action?.startsWith('planner-')) return plannerAction(action, key, now);
  if (action?.startsWith('clock-')) return handleClockAction(action, key, now);
  const quest = byId(state.quests, key);
  if (action === 'toggle-focus-sound') {
    soundExpanded = !soundExpanded;
    control.setAttribute('aria-expanded', String(soundExpanded));
    $('#timer-sound-panel').inert = !soundExpanded;
    return;
  }
  if (action === 'fullscreen-background-clear') {
    const previous = state.settings.fullscreenBackground;
    delete state.settings.fullscreenBackground;
    if (save()) updateFullscreenBackgroundPicker();
    else state.settings.fullscreenBackground = previous;
    return;
  }
  if (action === 'fullscreen-close') {
    if (document.fullscreenElement === $('#focus-fullscreen')) document.exitFullscreen();
    return;
  }
  if (action === 'fullscreen-sound' || action === 'play-focus-sound') {
    mutedFocusTimer = action === 'fullscreen-sound' && (focusAudio.isPlaying || focusAudio.pending)
      ? state.timer?.created ?? null : null;
    syncFocusAudio();
    updateAudioStatus();
    return;
  }
  if (action === 'focus-pledge') return editFocusPledge(now);
  if (action === 'fullscreen-focus') {
    const mode = activeFullscreenTheme();
    const panel = $('#focus-fullscreen');
    panel.dataset.modeTheme = mode;
    const image = $('#fullscreen-background');
    const background = mode === 'background' ? fullscreenBackground() : '';
    image.hidden = !background;
    if (background) image.src = background;
    else image.removeAttribute('src');
    const timer = state.timer;
    drawFullscreenClock($('#clock').textContent, timer ? timer.remaining - elapsed(timer, now) : state.settings.focus * MINUTE,
      timer?.duration ?? remaining);
    updateAudioStatus();
    $('#focus-fullscreen').requestFullscreen()
      .then(() => $('#fullscreen-close').focus({ preventScroll: true }))
      .catch(() => notify('Full-screen timer could not open.'));
    return;
  }
  if (action === 'mark-notifications-read') {
    for (const entry of state.notifications ?? []) entry.read = true;
    save();
    render(now);
    return;
  }
  if (action === 'preview-notification-bell') {
    playTimerBell(control.form.elements.notificationBell.value).catch(() => notify('Could not play the preview.'));
    return;
  }
  if (action === 'stop-alarm-sound') {
    dismissRingingAlarm();
    return;
  }
  if (action === 'open-popout') {
    if (popupVisible) window.wayfarerTimer.dismiss();
    else syncPopup(true);
    return;
  }
  if (action === 'new') return newQuest(key || 'today');
  if (action === 'project-task' && byId(state.projects, key)) return newQuest('backlog', '', key);
  if (action === 'project-pin') {
    const project = byId(state.projects, key);
    if (!project) return;
    project.pinned = !project.pinned;
    save();
    render(now);
    return;
  }
  if (action === 'project-edit') {
    const project = byId(state.projects, key);
    return openDialog(project ? 'Rename project' : 'Add project',
      `<label>Project name<input name="name" maxlength="80" value="${escapeHtml(project?.name)}" required autofocus></label>`,
      project ? 'Save project' : 'Add project', data => {
        const name = data.get('name').trim();
        if (!name || state.projects.some(item => item !== project && item.name.toLowerCase() === name.toLowerCase())) {
          notify('Enter a unique project name.');
          return false;
        }
        if (project) project.name = name;
        else state.projects.push({ id: id(), name });
        return true;
      });
  }
  if (action === 'archive-task' && quest && !quest.completed && !isFocusLocked(state, quest)) {
    quest.archivedAt = now;
    for (const day of Object.values(state.days)) {
      if (!day.settled) day.quests = day.quests.filter(id => id !== quest.id);
    }
    $('#dialog').close();
    save();
    render(now);
    notify('Task archived. Restore it from Archived Tasks.');
    return;
  }
  if (action === 'archived-tasks') {
    const archived = state.quests.filter(task => task.archivedAt && !task.deletedAt);
    return openDialog('Archived tasks', archived.map(task => `<div class="quest row between">
      <span>${escapeHtml(task.title)}</span>${button('restore-task', 'Restore', task.id)}</div>`).join('') ||
      '<p class="muted">No archived tasks.</p>', '', null);
  }
  if (action === 'restore-task' && quest?.archivedAt) {
    delete quest.archivedAt;
    $('#dialog').close();
    save();
    render(now);
    notify('Task restored to Backlog.');
    return;
  }
  if ((action === 'quest-details' || action === 'edit-task-details') && quest) {
    const currentStatus = () => questColumn(quest, state.days[dayInfo(state, Date.now()).key]?.quests ?? []);
    const status = currentStatus();
    const statusBadge = () => {
      const key = currentStatus();
      const label = key === 'backlog' ? 'Not started' : columns.find(([column]) => column === key)[1];
      return `<span class="quest-status status-${key}"><i aria-hidden="true"></i>${label}</span>`;
    };
    if (action === 'quest-details') return showTaskDetails(quest, statusBadge());
    return openDialog('Edit task', taskLayout(taskTextFields(quest), `
      <div class="task-field-pair">${taskFocusField(quest.target)}
        ${isFocusLocked(state, quest) ? `<div class="task-detail-status"><span class="muted small">Status</span>${statusBadge()}</div>` :
          `<label>Status<select name="status">${columns.map(([key, label]) =>
            `<option value="${key}" ${key === status ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`}</div>
      <label>Project<select name="project"><option value="">Unassigned</option>
        ${state.projects.map(project => `<option value="${escapeHtml(project.id)}" ${quest.project === project.id ? 'selected' : ''}>${escapeHtml(project.name)}</option>`).join('')}
      </select></label>
      ${taskDateField(quest.plannedDate)}${taskScheduleFields(quest)}
      <p class="muted small">Move the task to Today to commit to the daily cutoff.</p>
      ${quest.completed || isFocusLocked(state, quest) ? '' : `<div class="actions">${button('archive-task', 'Archive task', quest.id)}</div>`}`),
      'Save task', data => {
        const date = data.get('plannedDate');
        if (date && !validQuestDate(date)) return false;
        const title = data.get('title').trim();
        const target = Number(data.get('target'));
        if (!title || !Number.isInteger(target) || target < 1 || target > 1440) return false;
        const targetStatus = data.get('status');
        if (targetStatus && targetStatus !== 'done' && !applyQuestStatus(quest, targetStatus, now)) return false;
        if (quest.completed && title !== quest.title) {
          const award = state.ledger[completionAwardIndex(state, quest)];
          if (award && !award.questId) award.questId = quest.id;
        }
        quest.title = title;
        quest.target = target;
        quest.description = data.get('description').trim();
        const time = taskTimeFromForm(data, title, quest.description);
        setTaskScheduleTime(quest, time, time !== mentionedTaskTime(title, quest.description));
        quest.plannedDate = date || (quest.reminderTime ? dateKey(now) : '');
        assignTaskProject(state, quest, byId(state.projects, data.get('project'))?.id ?? null);
        return targetStatus !== 'done' || applyQuestStatus(quest, targetStatus, now);
      }, 'task-details', '', () => {
        showTaskDetails(quest, statusBadge());
        $('#form [data-action="edit-task-details"]').focus({ preventScroll: true });
      });
  }
  if (action === 'clear-all-data') {
    openDialog('Clear all Wayfarer data?',
      '<p>This permanently clears tasks, descriptions, journals, focus history, habit checkmarks, recurring schedules, preferences, and every local backup.</p>' +
      '<label>Type CLEAR to confirm<input name="confirmation" required pattern="CLEAR" autocomplete="off" spellcheck="false" autofocus></label>',
      'Clear all data', data => {
        if (data.get('confirmation') !== 'CLEAR') return false;
        const result = window.wayfarerProgress.clear();
        if (result.error) {
          notify(result.error);
          return false;
        }
        dataGeneration++;
        focusAudio.stop();
        finishCardDrag();
        state = result.state;
        try {
          localStorage.clear();
          sessionStorage.clear();
        } catch {
          // The fresh progress file prevents legacy browser data from being imported.
        }
        habitMonth = null;
        scheduleUndo = null;
        enableProductivity(state);
        finishCalendarDrag();
        questCalendar = null; questWeek = null; questFilters = { search: '', status: '', project: '' };
        reportFilters = { preset: 'week', from: '', through: '', project: '' };
        state.conversation = [];
        chosen = null;
        manualPopup = false;
        journalDay = dateKey(Date.now());
        journalMonth = null;
        journalMenu = null;
        removedJournalBlock = null;
        lastJournalBlock = null;
        page = 'camp';

        notify(result.warning || 'All Wayfarer data cleared.');
        return true;
      });
    $('#form .primary').classList.add('danger');
    return;
  }
  if (action === 'theme' && Object.hasOwn(themes, key)) {
    state.settings.theme = key;
    document.documentElement.dataset.theme = key;
    document.querySelectorAll('[data-action="theme"]').forEach(swatch => {
      swatch.setAttribute('aria-pressed', swatch.dataset.id === key);
    });
    save();
    return;
  }
  if (action === 'dismiss') return $('#dialog').close();
  if (action === 'save-folder') {
    window.wayfarerProgress.openFolder().then(error => {
      if (error) notify('Open this folder in File Explorer: ' + progressPath);
    }).catch(() => notify('Open this folder in File Explorer: ' + progressPath));
    return;
  }
  if (action === 'goto-quests') page = 'quests';
  if (action === 'commit' && quest) commit(state, quest, now);
  if (action === 'delete-task' && quest && !quest.completed && !quest.deletedAt) {
    return openDialog('Delete task?',
      `<p>Remove <strong>${escapeHtml(quest.title)}</strong> and cancel its reminder. Logged focus time stays in your reports.</p>`,
      'Delete task', (_, time) => {
        if (state.timer?.quest === quest.id) {
          if (state.timer.shared) { notify('End the shared focus session before deleting this task.'); return false; }
          pause(state, time);
          state.timer = null;
        }
        quest.deletedAt = time;
        for (const day of Object.values(state.days)) {
          if (!day.settled) day.quests = day.quests.filter(id => id !== quest.id);
        }
        return true;
      }, '', '', () => {
        $('#dialog').close();
        notify('Task deleted.');
      });
  }
  if (action === 'delete-completion' && quest?.completed) {
    return openDialog('Delete completed task?',
      `<p>Remove <strong>${escapeHtml(quest.title)}</strong> from the task board and reverse its completion XP. Logged focus time stays in your reports.</p>`,
      'Delete task', (_, time) => {
        const amount = deleteCompletion(state, quest, time);
        if (amount === null) {
          notify('The task could not be removed.');
          return false;
        }
        notify('Task deleted · ' + amount + ' completion XP reversed');
        return true;
      });
  }
  const markingDone = action === 'complete' && quest && !quest.completed;
  if (markingDone) {
    const endingFocus = state.timer?.mode === 'focus';
    complete(state, quest, now);
    if (endingFocus && !state.timer) pendingBreak = { workspace: state, created: now };
    notify('Task completed · +' + state.ledger.at(-1).amount + ' XP · ' + tierOf(xpTotal(state)).name);
  }
  if (action === 'focus' || action === 'rest') {
    const mode = action === 'focus' ? 'focus' : 'rest';
    if (state.timer && (state.timer.quest !== (quest?.id ?? null) || state.timer.mode !== mode)) {
      notify('End the current session at the Overview before starting another.');
      page = 'camp';
    } else if (!state.timer) {
      startOverviewTimer(quest, mode, now);
      chosen = quest?.id ?? chosen;
      page = 'camp';
    } else page = 'camp';
  }
  if (action === 'pause') pause(state, now);
  if (action === 'resume' && state.timer) state.timer.started = now;
  if (action === 'stop' && state.timer) {
    if (state.timer.mode === 'focus') pendingBreak = { workspace: state, created: now };
    pause(state, now);
    state.timer = null;
    notify('Session logged.');
  }
  if (action) {
    save();
    render(now);
    if (markingDone) {
      const entry = [...boardView.querySelectorAll('[data-task-entry]')].find(node => node.dataset.taskEntry === key);
      (entry?.closest('.kanban-card') ?? entry)?.classList.add('task-completed-pulse');
    }
  }
});

$('#form').addEventListener('submit', event => {
  event.preventDefault();
  const now = Date.now();
  refresh(now);
  taskSaveNotice = '';
  if (!submitDialog?.(new FormData(event.currentTarget), now)) return;
  const afterSave = afterDialogSave;
  if (!afterSave) $('#dialog').close();
  const saved = save();
  render(now);
  if (saved) {
    afterSave?.();
    if (taskSaveNotice) notify(taskSaveNotice);
  }
});

document.addEventListener('submit', event => {
  if (event.target.id !== 'settings-form') return;
  event.preventDefault();
  const data = new FormData(event.target);
  const reminderTime = readAppTime(data.get('reminderTime'));
  const reminderTimeChanged = reminderTime !== (state.settings.reminderTime ?? '09:00');
  const now = Date.now();
  const reconciled = recurrence.reconcileElapsed(state, now);
  if (reconciled) refresh(now);
  manualPopup = false;
  state.settings = { ...state.settings, focus: Number(data.get('focus')), rest: Number(data.get('rest')), cutoff: readAppTime(data.get('cutoff')), timeFormat: data.get('timeFormat') === '12' ? '12' : '24', floatingTimer: data.has('floatingTimer'),
    keepInTray: data.has('keepInTray'), startInTray: data.has('startInTray'),
    timerAlerts: data.has('timerAlerts'), timerChime: data.has('timerChime'), notificationBell: data.get('notificationBell'),
    dailyReminder: data.has('dailyReminder'), reminderTime, taskReminderLead: Number(data.get('taskReminderLead')) };
  if (reminderTimeChanged) {
    reminderScheduleVersion++;
    lastReminderCheck = undefined;
    delete state.settings.lastTaskReminderDay;
  }
  const saved = save();
  refresh();
  render();
  if (saved) notify('Settings saved.');
});

document.addEventListener('input', event => {
  if (event.target.id !== 'focus-volume') return;
  state.settings.focusVolume = Number(event.target.value) / 100;
  $('#focus-volume-label').textContent = event.target.value + '%';
  save();
});
document.addEventListener('change', event => {
  if (event.target.id === 'fullscreen-background-file') {
    saveFullscreenBackground(event.target.files[0], event.target);
    return;
  }
  if (event.target.id === 'fullscreen-theme' && Object.hasOwn(fullscreenThemes, event.target.value)) {
    state.settings.fullscreenTheme = event.target.value;
    $('.fullscreen-background-setting').hidden = activeFullscreenTheme() !== 'background';
    save();
    return;
  }
  if (event.target.id === 'interface-font' && Object.hasOwn(fonts, event.target.value)) {
    state.settings.font = event.target.value;
    document.documentElement.dataset.font = state.settings.font;
    save();
    return;
  }
  if (event.target.id === 'focus-sound') {
    state.settings.focusSound = event.target.value;
    save();
    return;
  }
  if (event.target.id !== 'journal-date' || !event.target.value) return;
  journalDay = event.target.value;
  journalMonth = null;
  render();
});


window.wayfarerTimer.onVisibility(visible => {
  popupVisible = visible;
  $('#open-popout').textContent = visible ? 'Close pop-out timer' : 'Open pop-out timer';
});

render();
refresh();
syncPopup();
syncFocusAudio();
window.wayfarerTimer.onToggle(expected => {
  const now = Date.now();
  refresh(now);
  const timer = state.timer;
  if (window.wayfarerCloudAccount && state.cloudWorkspaceSync?.enabled &&
      ((timer?.shared && timer.started === expected.started && timer.created === expected.created) || expected.breakReady)) {
    runSharedTimerAction(expected.breakReady ? 'rest' : timer.started === null ? 'resume' : 'pause');
    return;
  }
  if (expected.breakReady) {
    if (breakOffer()?.created !== expected.created || !startOverviewTimer(null, 'rest', now)) return;
  } else {
    if (!timer || timer.started !== expected.started || timer.created !== expected.created) return;
    if (timer.started === null) timer.started = now;
    else pause(state, now);
  }
  save();
  if (page === 'camp') render(now);
});
window.wayfarerNotifications.onOpenCentre(async () => {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  page = 'notifications';
  render();
});
window.wayfarerNotifications.onOpenOverview(async () => {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  page = 'camp';
  render();
  $('.overview-plan')?.scrollIntoView({ block: 'nearest' });
});

const windowControls = document.querySelector('.window-controls');
windowControls.addEventListener('click', event => {
  const button = event.target.closest('[data-window-control]');
  if (!button) return;
  event.stopPropagation();
  window.wayfarerWindow.control(button.dataset.windowControl);
});
window.wayfarerWindow.onMaximized(maximized => {
  const button = windowControls.querySelector('[data-window-control="maximize"]');
  const label = maximized ? 'Restore window' : 'Maximize';
  button.dataset.maximized = maximized;
  button.setAttribute('aria-label', label);
});

window.wayfarerWindow.onStopAlarm(dismissRingingAlarm);
window.wayfarerWindow.onOpenPopout(() => syncPopup(true));

setInterval(refresh, 250);




































