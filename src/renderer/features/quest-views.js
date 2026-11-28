'use strict';

const questDateKey = typeof module !== 'undefined' ? require('../../domain/game').dateKey : dateKey;
function validQuestDate(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value) &&
    value >= '1900-01-01' && value <= '9999-12-31' && questDateKey(new Date(value + 'T12:00:00')) === value;
}
function questDisplayDate(data, quest) {
  if (validQuestDate(quest.plannedDate)) return quest.plannedDate;
  if (quest.completed) return questDateKey(quest.completed);
  return Object.keys(data.days ?? {}).filter(key => validQuestDate(key) && data.days[key].quests.includes(quest.id)).sort().at(-1) ?? '';
}
function shiftQuestDay(key, count) {
  const date = new Date(key + 'T12:00:00'); date.setDate(date.getDate() + count); return questDateKey(date);
}
function questCalendarMonth(month) {
  const first = month + '-01'; const date = new Date(first + 'T12:00:00');
  const start = shiftQuestDay(first, -date.getDay());
  return Array.from({length:42}, (_,i) => shiftQuestDay(start,i));
}
function questWeekDays(day) {
  const offset = (new Date(day + 'T12:00:00').getDay() + 6) % 7;
  return Array.from({length:7}, (_,i) => shiftQuestDay(day, -offset + i));
}

let questCalendar = null;
let questWeek = null;
let questFilters = { search:'', status:'', project:'' };
const questViews = { kanban:'Kanban', calendar:'Calendar', list:'List', timeline:'Timeline' };
const chosenQuestView = () => Object.hasOwn(questViews,state.settings.questView) ? state.settings.questView : 'kanban';
function collapseRecurringTasks(tasks, today, todayIds, timerId) {
  const committed = new Set(todayIds);
  const representatives = new Map();
  const rank = task => {
    if (!task.completed && task.id === timerId) return 0;
    if (!task.completed && committed.has(task.id)) return 1;
    if (task.plannedDate === today) return task.completed ? 3 : 2;
    if (!task.completed) return task.plannedDate > today ? 4 : 5;
    return 6;
  };
  for (const task of tasks) {
    if (!task.recurrenceId) continue;
    const previous = representatives.get(task.recurrenceId);
    const priority = rank(task);
    if (!previous || priority < previous.priority ||
        (priority === previous.priority && (priority === 4 ? task.plannedDate < previous.task.plannedDate :
          priority === 6 ? task.completed > previous.task.completed : task.plannedDate > previous.task.plannedDate))) {
      representatives.set(task.recurrenceId, { task, priority });
    }
  }
  return tasks.filter(task => !task.recurrenceId || representatives.get(task.recurrenceId).task === task);
}

const recurringTaskBadge = task => task.recurrenceId ? '<span class="task-recurring-badge">Recurring</span>' : '';

function boardSelection(todayIds, today = dayInfo(state, Date.now()).key) {
  const query = questFilters.search.trim().toLocaleLowerCase();
  const tasks = state.quests.filter(quest => !quest.deletedAt && !quest.archivedAt && !quest.recurrenceHidden &&
    (!questFilters.status || questColumn(quest,todayIds) === questFilters.status) &&
    (!questFilters.project || quest.project === questFilters.project) &&
    (!query || [quest.title,quest.description,byId(state.projects,quest.project)?.name]
      .some(text => String(text ?? '').toLocaleLowerCase().includes(query))));
  return ['kanban', 'list'].includes(chosenQuestView()) ? collapseRecurringTasks(tasks, today, todayIds, state.timer?.quest) : tasks;
}
function questStatusBadge(quest,todayIds) {
  const key=questColumn(quest,todayIds);
  return `<span class="quest-status status-${key}"><i aria-hidden="true"></i>${columns.find(([id])=>id===key)[1]}${isFocusLocked(state,quest)?' · locked':''}</span>`;
}
function questViewControls(selected,count) {
  return `<div class="quest-view-toolbar"><div class="quest-view-switch" role="group" aria-label="Task board view">
    ${Object.entries(questViews).map(([key,label])=>`<button type="button" data-qv-view="${key}" aria-pressed="${selected===key}">${label}</button>`).join('')}</div>
    <div class="actions">${scheduleUndo?'<button type="button" data-priority="undo-schedule">Undo date move</button>':''}<button type="button" data-priority="recurring">Recurring tasks</button><button type="button" data-action="archived-tasks">Archived tasks</button><span class="muted small">${count} ${count===1?'task':'tasks'}</span></div></div>
    <div class="quest-filterbar"><label class="quest-search"><span class="visually-hidden">Search tasks</span><input id="quest-search" type="search" placeholder="Search tasks…" value="${escapeHtml(questFilters.search)}"></label>
    <label><span class="visually-hidden">Filter by status</span><select data-qv-filter="status"><option value="">All statuses</option>${columns.map(([key,label])=>`<option value="${key}" ${questFilters.status===key?'selected':''}>${label}</option>`).join('')}</select></label>
    <label><span class="visually-hidden">Filter by project</span><select data-qv-filter="project"><option value="">All projects</option>${state.projects.map(p=>`<option value="${escapeHtml(p.id)}" ${questFilters.project===p.id?'selected':''}>${escapeHtml(p.name)}</option>`).join('')}</select></label>
    </div><div class="quest-filter-actions"><button type="button" data-qv-clear ${questFilters.search || questFilters.status || questFilters.project ? '' : 'disabled'}>Clear filters</button></div>`;
}
function questBoard(todayIds,day,now) {
  const view=chosenQuestView(); const quests=boardSelection(todayIds,day.key);
  return heading('Commitments','Tasks','A place for everything you want to move forward.') +
    questViewControls(view,quests.length) +
    (view==='kanban'?`<p class="muted small quest-view-note">Recurring tasks are grouped by series. Drag cards to reorder or move them · ${escapeHtml(dayLabel(day.key))} · Cutoff ${escapeHtml(dueLabel(day.due))}</p>`:
    view==='list'?'<p class="muted small quest-view-note">Recurring tasks are grouped by series.</p>':
    view==='timeline' && state.settings.timelineMode==='day' ? '<p class="muted small quest-view-note">Drag a task onto the schedule, or use Schedule to set an exact time.</p>' :
    '<p class="muted small quest-view-note">Drag tasks between days to update their planned dates. Undated tasks use their completion or latest commitment date.</p>')+
    `<div class="task-view-window"><div class="task-view-body">${view==='kanban'?questKanban(todayIds,day,now):view==='calendar'?questCalendarView(quests,todayIds,day):view==='list'?questListView(quests,todayIds,now):questTimelineView(quests,todayIds,day,now)}</div></div>`;
}
function questScheduleHeader(title,subtitle,kind,values='') {
  return `<header class="row between quest-schedule-header"><div><span class="eyebrow">${subtitle}</span><h2>${escapeHtml(title)}</h2></div><div class="actions">
    <button type="button" data-qv-nav="${kind}-previous" aria-label="Previous ${kind}">‹</button>${values}
    <button type="button" data-qv-nav="${kind}-next" aria-label="Next ${kind}">›</button><button type="button" data-qv-nav="${kind}-today">Today</button></div></header>`;
}
function questCalendarView(quests,todayIds,day) {
  const month=questCalendar ?? day.key.slice(0,7); const days=questCalendarMonth(month);
  const title=new Date(month+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
  const dates=new Map(); const unscheduled=[];
  for(const quest of quests){const date=questDisplayDate(state,quest);if(!date)unscheduled.push(quest);else{if(!dates.has(date))dates.set(date,[]);dates.get(date).push(quest)}}
  return `<section class="card quest-calendar">${questScheduleHeader(title,'Monthly plan','month',`<label class="visually-hidden" for="quest-month-picker">Task month</label><input id="quest-month-picker" type="month" min="1900-01" max="9999-12" value="${month}">`)}
    <div class="quest-calendar-scroll"><div class="quest-month-week">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<span>${d}</span>`).join('')}</div><div class="quest-month-grid">
    ${days.map(date=>`<div data-calendar-day="${date}" class="quest-day ${date.slice(0,7)!==month?'outside-month':''} ${date===dateKey(Date.now())?'is-today':''}"><div class="row between quest-day-top"><span>${Number(date.slice(-2))}</span>
    <button type="button" class="quest-day-add" data-qv-add="${date}" aria-label="Add task on ${escapeHtml(dayLabel(date))}">＋</button></div>
    <div class="quest-day-items">${(dates.get(date)??[]).map(quest=>`<button type="button" data-calendar-quest="${escapeHtml(quest.id)}" class="quest-calendar-item ${quest.completed?'is-complete':''}" data-action="quest-details" data-id="${escapeHtml(quest.id)}" title="${escapeHtml(quest.title)}"><span class="quest-calendar-dot status-${questColumn(quest,todayIds)}" aria-hidden="true">${quest.completed?'✓':''}</span><span>${escapeHtml(quest.title)}</span></button>`).join('')}</div></div>`).join('')}
    </div></div></section>${questUnscheduled(unscheduled,todayIds)}`;
}
function questUnscheduled(quests,todayIds) {
  return `<section class="card quest-unscheduled"><div class="row between"><div><span class="eyebrow">Without a date</span><h3>Unscheduled <span class="muted small">${quests.length}</span></h3></div><button type="button" data-qv-add="">＋ Add task</button></div>
    ${quests.length?`<div class="quest-unscheduled-items">${quests.map(q=>`<button type="button" data-action="quest-details" data-id="${escapeHtml(q.id)}">${escapeHtml(q.title)}${questStatusBadge(q,todayIds)}</button>`).join('')}</div>`:'<p class="muted small">Every matching quest has a date.</p>'}</section>`;
}
function questListView(quests,todayIds,now) {
  if(!quests.length)return '<div class="card quest-view-empty"><h3>No matching quests</h3><p class="muted">Add a task or adjust your filters to begin.</p><button type="button" data-action="new">＋ Add task</button></div>';
  const sorted=[...quests].sort((a,b)=>Number(Boolean(a.completed))-Number(Boolean(b.completed)) || (questDisplayDate(state,a)||'9999').localeCompare(questDisplayDate(state,b)||'9999') || a.title.localeCompare(b.title));
  return `<section class="card quest-list-panel"><div class="quest-list-scroll"><table class="quest-list-table"><caption class="visually-hidden">All matching tasks</caption><thead><tr><th scope="col">Task</th><th scope="col">Status</th><th scope="col">Date</th><th scope="col">Focus / target</th><th scope="col">Actions</th></tr></thead><tbody>
    ${sorted.map(q=>`<tr data-task-entry="${escapeHtml(q.id)}"><td><button type="button" class="quest-list-title" data-action="quest-details" data-id="${escapeHtml(q.id)}">${escapeHtml(q.title)}</button><span class="small muted">${escapeHtml(byId(state.projects,q.project)?.name??'Unassigned')} ${recurringTaskBadge(q)}</span></td><td>${questStatusBadge(q,todayIds)}</td>
    <td><button type="button" class="quest-date-link" data-action="quest-details" data-id="${escapeHtml(q.id)}" aria-label="Edit date for ${escapeHtml(q.title)}">${questDisplayDate(state,q)||'Set date'}</button></td><td class="mono small">${safeMinutes(activeFocus(state,q,now))} / ${q.target} min</td>
    <td><div class="actions">${button('quest-details','Details',q.id)}${q.completed?button('delete-completion','Delete',q.id):button('focus','Focus',q.id)+button('complete','Mark done',q.id)}</div></td></tr>`).join('')}</tbody></table></div></section>`;
}
function questTimelineView(quests,todayIds,day,now) {
  const mode = state.settings.timelineMode === 'day' ? 'day' : 'week';
  const switcher = `<div class="quest-view-switch planner-mode" role="group" aria-label="Timeline period">
    <button type="button" data-timeline-mode="day" aria-pressed="${mode === 'day'}">Day</button>
    <button type="button" data-timeline-mode="week" aria-pressed="${mode === 'week'}">Week</button></div>`;
  if (mode === 'day') return plannerDayView(quests,todayIds,day,now,switcher);
  const dates=questWeekDays(questWeek??day.key);const title=new Date(dates[0]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+' – '+new Date(dates[6]+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  return switcher + `<section class="card quest-timeline">${questScheduleHeader(title,'Weekly agenda','week',`<label class="visually-hidden" for="quest-week-picker">Week containing date</label><input type="date" id="quest-week-picker" min="1900-01-01" max="9999-12-31" value="${dates[0]}">`)}
    ${dates.map(date=>{const items=quests.filter(q=>questDisplayDate(state,q)===date);return `<section class="quest-agenda-day ${date===dateKey(Date.now())?'is-today':''}"><div class="quest-agenda-date"><span>${new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})}</span><strong>${Number(date.slice(-2))}</strong><small>${items.length} ${items.length===1?'task':'tasks'}</small></div>
    <div class="quest-agenda-content">${items.map(q=>`<article class="quest-agenda-item">${questStatusBadge(q,todayIds)}${questRow(q,todayIds,now,true,false,true)}</article>`).join('')}
    <button type="button" class="quest-agenda-add" data-qv-add="${date}">＋ ${items.length?'Add task':'Plan a task'}</button></div></section>`}).join('')}</section>${questUnscheduled(quests.filter(q=>!questDisplayDate(state,q)),todayIds)}`;
}

if(typeof module !== 'undefined') {
  module.exports={validQuestDate,questDisplayDate,shiftQuestDay,questCalendarMonth,questWeekDays,collapseRecurringTasks};
} else {
  boardView.addEventListener('click',event=>{
    const period = event.target.closest('[data-timeline-mode]');
    if (period) {
      state.settings.timelineMode = period.dataset.timelineMode;
      save();
      render();
      boardView.querySelector('[data-timeline-mode="' + state.settings.timelineMode + '"]')?.focus();
      return;
    }
    const view=event.target.closest('[data-qv-view]');
    if (view) {
      const next = view.dataset.qvView;
      const current = chosenQuestView();
      if (next === current) {
        activeViewAnimation?.cancel();
        return;
      }
      finishCardDrag();
      const views = Object.keys(questViews);
      const direction = Math.sign(views.indexOf(next) - views.indexOf(current));
      const outgoing = boardView.querySelector('.task-view-window > .task-view-body:not(.task-view-outgoing)');
      state.settings.questView = next;
      save();
      render();
      boardView.querySelector(`[data-qv-view="${next}"]`)?.focus({ preventScroll: true });
      const viewport = boardView.querySelector('.task-view-window');
      swipeViews(outgoing, viewport, direction);
      return;
    }
    if(event.target.closest('[data-qv-clear]')){questFilters={search:'',status:'',project:''};render();document.querySelector('#quest-search').focus();return}
    const add=event.target.closest('[data-qv-add]');
    if(add){newQuest('backlog',add.dataset.qvAdd);return}
    const nav=event.target.closest('[data-qv-nav]');
    if(!nav)return;
    const [kind,direction]=nav.dataset.qvNav.split('-');const today=dayInfo(state,Date.now()).key;
    if (kind === 'day') {
      const date = dateKey(Date.now());
      const next = direction === 'today' ? date : shiftQuestDay(plannerDate ?? date, direction === 'next' ? 1 : -1);
      if (validQuestDate(next)) plannerDate = next;
    } else if(kind==='month'){
      if(direction==='today')questCalendar=today.slice(0,7);
      else{const date=new Date((questCalendar??today.slice(0,7))+'-01T12:00:00');date.setMonth(date.getMonth()+(direction==='next'?1:-1));const key=dateKey(date);if(validQuestDate(key))questCalendar=key.slice(0,7)}
    }else {const next=direction==='today'?today:shiftQuestDay(questWeek??today,direction==='next'?7:-7);if(validQuestDate(next))questWeek=next;}
    render();
  });
  boardView.addEventListener('change',event=>{
    if (event.target.id === 'planner-date' && validQuestDate(event.target.value)) {
      plannerDate = event.target.value;
      render();
      document.querySelector('#planner-date')?.focus();
    }
    if(event.target.id==='quest-week-picker'&&event.target.validity.valid&&validQuestDate(event.target.value)){questWeek=event.target.value;render();document.querySelector('#quest-week-picker').focus()}
    const field=event.target.dataset.qvFilter;
    if(field){questFilters[field]=event.target.value;render();document.querySelector('[data-qv-filter="'+field+'"]').focus()}
    if(event.target.id==='quest-month-picker'&&event.target.validity.valid&&validQuestDate(event.target.value+'-01')){questCalendar=event.target.value;render();document.querySelector('#quest-month-picker').focus()}
  });
  boardView.addEventListener('input',event=>{
    if(event.target.id!=='quest-search')return;
    const caret=event.target.selectionStart;questFilters.search=event.target.value;render();const input=document.querySelector('#quest-search');input.focus();input.setSelectionRange(caret,caret);
  });
}




