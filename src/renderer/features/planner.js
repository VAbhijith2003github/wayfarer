'use strict';

let plannerDate;
const plannerHourHeight = 88;
const appMinuteLabel24 = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const plannerMinutes = time => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

function primaryPlannerBlock(task) {
  if (!task?.plannedDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.reminderTime ?? '') || task.archivedAt || task.deletedAt || task.recurrenceHidden) return;
  const start = plannerMinutes(task.reminderTime);
  return { id: 'primary:' + task.id, taskId: task.id, date: task.plannedDate, start,
    end: Math.min(1440, start + (task.scheduleDuration ?? task.target ?? 30)), primary: true };
}

function plannerBlocks(date) {
  const manual = (state.plannerBlocks ?? []).filter(block => block.date === date &&
    !block.id.startsWith('mention:') && (!block.taskId || state.quests.some(task => task.id === block.taskId && !task.deletedAt && !task.archivedAt && !task.recurrenceHidden)));
  const timed = state.quests.filter(task => task.plannedDate === date).map(primaryPlannerBlock).filter(Boolean);
  return [...manual, ...timed];
}

function plannerFindBlock(key) {
  return byId(plannerBlocks($('#planner-date')?.value ?? plannerDate ?? dateKey(Date.now())), key);
}

function setPrimaryBlock(task, date, start, end) {
  if (task.plannedDate !== date) delete task.reminderSentFor;
  task.plannedDate = date;
  task.scheduleDuration = end - start;
  setTaskScheduleTime(task, appMinuteLabel24(start));
}

function removePlannerBlock(block) {
  if (block.primary) setTaskScheduleTime(byId(state.quests, block.taskId), '');
  else state.plannerBlocks = (state.plannerBlocks ?? []).filter(item => item.id !== block.id);
}

function savePlannerBlockPosition(block, start, end) {
  if (block.primary) setPrimaryBlock(byId(state.quests, block.taskId), block.date, start, end);
  else Object.assign(block, { start, end });
}

let plannerUndo;
const plannerFields = ['title', 'description', 'plannedDate', 'reminderTime', 'reminderSentFor', 'scheduleDuration'];

function rememberPlannerChange(task, blockId) {
  const workspace = state;
  const fields = () => task ? Object.fromEntries(plannerFields.map(key => [key, task[key]])) : null;
  const block = () => byId(state.plannerBlocks ?? [], blockId);
  const before = fields();
  const previousBlock = block() ? { ...block() } : null;
  return () => {
    const after = JSON.stringify([fields(), block()]);
    plannerUndo = {
      valid: () => state === workspace && (!task || (!task.deletedAt && !task.archivedAt && byId(state.quests, task.id) === task)) &&
        JSON.stringify([fields(), block()]) === after,
      restore: () => {
        if (task) for (const key of plannerFields) {
          if (before[key] === undefined) delete task[key];
          else task[key] = before[key];
        }
        if (blockId) {
          state.plannerBlocks = (state.plannerBlocks ?? []).filter(item => item.id !== blockId);
          if (previousBlock) state.plannerBlocks.push(previousBlock);
        }
      }
    };
  };
}

function migratePlannerMentions() {
  if (state.plannerMentionVersion === 1) return false;
  const oldBlocks = state.plannerBlocks ?? [];
  const moved = new Map(oldBlocks.filter(block => block.id.startsWith('mention:')).map(block => [block.id, block]));
  const hidden = new Set(state.plannerHiddenMentions ?? []);
  const adoptedMentions = new Set();
  for (const task of state.quests) {
    const primary = primaryPlannerBlock(task);
    if (!primary) continue;
    const oldId = 'mention:' + task.id + ':' + task.plannedDate + ':' + task.reminderTime;
    const original = moved.get(oldId);
    if (original) {
      adoptedMentions.add(oldId);
      setPrimaryBlock(task, original.date, original.start, original.end);
    }
    else if (hidden.has(oldId)) setTaskScheduleTime(task, '');
  }
  // Unmatched old blocks may represent work planned before a later @time edit.
  state.plannerBlocks = oldBlocks.flatMap(block => {
    if (!block.id.startsWith('mention:')) return [block];
    const task = byId(state.quests, block.taskId);
    if (!task || task.deletedAt || task.archivedAt || task.recurrenceHidden) return [];
    const matched = adoptedMentions.has(block.id);
    return matched ? [] : [{ ...block, id: id(), fromMention: false }];
  });
  delete state.plannerHiddenMentions;
  state.plannerMentionVersion = 1;
  return true;
}

function plannerFocusHistory(date) {
  const start = +dayStart(date);
  const end = +advanceDay(dayStart(date), 1);
  return state.sessions.filter(session => session.mode === 'focus' &&
    session.start < end && session.start + session.duration > start).map(session => {
    const localMinute = time => {
      const date = new Date(time);
      return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
    };
    const from = session.start <= start ? 0 : localMinute(session.start);
    const finish = session.start + session.duration;
    const through = finish >= end ? 1440 : localMinute(finish);
    const title = byId(state.quests, session.quest)?.title ?? 'Focus session';
    const label = appMinuteLabel(Math.floor(from)) + '–' + appMinuteLabel(Math.floor(through));
    return `<div class="planner-block planner-history-block" data-start="${from}" data-end="${Math.max(from + 1, through)}"
      title="${escapeHtml('Logged focus · ' + title + ' · ' + label)}">
      <small>Focus · ${label}</small><span>${escapeHtml(title)}</span>
    </div>`;
  }).join('');
}

function plannerDayView(quests, todayIds, day, now, switcher) {
  const date = plannerDate ?? dateKey(now);
  const blocks = plannerBlocks(date);
  const tasks = quests.filter(task => questDisplayDate(state, task) === date ||
    state.days[date]?.quests.includes(task.id) || blocks.some(block => block.taskId === task.id));
  const backlog = quests.filter(task => !task.completed && !task.recurrenceId && !questDisplayDate(state, task) &&
    !blocks.some(block => block.taskId === task.id));
  const title = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date(date + 'T12:00:00'));
  const scheduledTasks = tasks.filter(task => blocks.some(block => block.taskId === task.id));
  const waitingTasks = tasks.filter(task => !task.completed && !scheduledTasks.includes(task));
  const taskRow = task => {
    const key = escapeHtml(task.id);
    const slots = blocks.filter(block => block.taskId === task.id).sort((a, b) => a.start - b.start);
    const committed = state.days[date]?.quests.includes(task.id);
    const status = task.completed ? 'Done' : committed ? 'Committed' : '';
    return `<div class="planner-task" draggable="${!task.completed}" data-planner-task="${key}">
      <div class="planner-task-heading">
        <button type="button" class="planner-task-title" data-action="quest-details" data-id="${key}">${escapeHtml(task.title)}</button>
        ${status ? `<span class="planner-task-status">${status}</span>` : ''}
      </div>
      ${slots.length ? `<div class="planner-task-slots">${slots.map(block =>
        `<button type="button" data-action="planner-edit-block" data-id="${escapeHtml(block.id)}" aria-label="Edit time block for ${escapeHtml(task.title)} at ${appMinuteLabel(block.start)}">${appMinuteLabel(block.start)}–${appMinuteLabel(block.end)}</button>`).join('')}</div>` : ''}
      <div class="planner-task-actions">
        ${!task.completed ? button('planner-schedule', primaryPlannerBlock(task)?.date === date ? 'Edit time' : 'Set time', task.id) : ''}
      </div>
    </div>`;
  };
  return `<section class="card planner-day"><div class="planner-toolbar">${switcher}${questScheduleHeader(title, 'Daily planner', 'day',
    `<label class="visually-hidden" for="planner-date">Planner date</label><input id="planner-date" type="date" min="1900-01-01" max="9999-12-31" value="${date}">`)}</div>
    <div class="planner-layout">
      <div class="planner-schedule">
        <div class="row between"><div><h3>Schedule</h3><span class="muted small">Planned blocks and logged focus</span></div><div class="actions">${plannerUndo?.valid() ? button('planner-undo', 'Undo') : ''}${button('planner-add-block', '＋ Add block')}</div></div>
        <div class="planner-scroll" tabindex="0" aria-label="Hourly schedule"><div class="planner-track">
          ${Array.from({ length: 24 }, (_, hour) => `<div class="planner-hour"><span>${appMinuteLabel(hour * 60)}</span>
            <button type="button" data-action="planner-add-block" data-id="${hour * 60}" aria-label="Add block at ${appMinuteLabel(hour * 60)}"></button></div>`).join('')}
          ${date === dateKey(now) ? '<div class="planner-now" aria-hidden="true"><span></span></div>' : ''}
          <div class="planner-drop-preview" hidden aria-hidden="true"></div>
          <div class="planner-blocks">${blocks.map(block => {
            const task = byId(state.quests, block.taskId);
            const name = task?.title ?? block.title ?? 'Task block';
            const key = escapeHtml(block.id);
            return `<div class="planner-block${task?.completed ? ' is-done' : ''}" data-planner-block="${key}" data-start="${block.start}" data-end="${block.end}" data-compact="${block.end - block.start < 30}" draggable="true">
              <button type="button" data-action="planner-edit-block" data-id="${key}" title="${escapeHtml(name)}"><small>${appMinuteLabel(block.start)}–${appMinuteLabel(block.end)}</small><span>${escapeHtml(name)}</span></button>
              <span class="planner-resize" aria-hidden="true"></span>
            </div>`;
          }).join('')}${plannerFocusHistory(date)}</div>
        </div></div>
      </div>
      <aside class="planner-task-list">
        <div class="planner-unschedule-drop" hidden>Drop here to unschedule this block</div>
        <div class="row between"><h3>Day tasks</h3><button type="button" data-qv-add="${date}">＋ Add task</button></div>
        <section class="planner-task-group"><h4>To schedule</h4>
          ${waitingTasks.map(taskRow).join('') || '<p class="muted small">Nothing waiting for a time slot.</p>'}</section>
        ${scheduledTasks.length ? `<section class="planner-task-group"><h4>Scheduled</h4>${scheduledTasks.map(taskRow).join('')}</section>` : ''}
        ${tasks.some(task => task.completed && !scheduledTasks.includes(task)) ? `<section class="planner-task-group"><h4>Done</h4>${tasks.filter(task => task.completed && !scheduledTasks.includes(task)).map(taskRow).join('')}</section>` : ''}
        ${backlog.length ? `<details><summary>Backlog · ${backlog.length}</summary><p class="muted small">Choose a task to bring into this day.</p>${backlog.map(taskRow).join('')}</details>` : ''}
      </aside>
    </div></section>`;
}

function mountPlanner(scrollTop) {
  const scroll = boardView.querySelector('.planner-scroll');
  if (!scroll) return;
  const blocks = [...scroll.querySelectorAll('.planner-block')].sort((a, b) => Number(a.dataset.start) - Number(b.dataset.start));
  let group = [];
  let end = -1;
  const positionGroup = () => group.forEach((element, index) => {
    element.style.left = (100 * index / group.length) + '%';
    element.style.width = (100 / group.length) + '%';
  });
  for (const element of blocks) {
    const start = Number(element.dataset.start);
    const finish = Number(element.dataset.end);
    if (start >= end) { positionGroup(); group = []; end = -1; }
    group.push(element);
    end = Math.max(end, finish);
    element.style.top = (start * plannerHourHeight / 60) + 'px';
    const height = (finish - start) * plannerHourHeight / 60;
    element.style.height = (element.classList.contains('planner-history-block') ? Math.max(5, height) : height) + 'px';
  }
  positionGroup();
  const now = new Date();
  const isToday = Boolean(scroll.querySelector('.planner-now'));
  const minute = now.getHours() * 60 + now.getMinutes();
  updatePlannerNow(+now);
  scroll.scrollTop = scrollTop ?? Math.max(0, (isToday ? minute - 90 : Number(blocks[0]?.dataset.start ?? 480) - 30) * plannerHourHeight / 60);
}

function updatePlannerNow(now) {
  const line = boardView.querySelector('.planner-now');
  if (!line) return;
  const date = new Date(now);
  if ($('#planner-date')?.value !== dateKey(now)) { line.hidden = true; return; }
  const minute = date.getHours() * 60 + date.getMinutes();
  line.style.top = (minute * plannerHourHeight / 60) + 'px';
  const label = 'Now · ' + appMinuteLabel(minute);
  if (line.firstElementChild.textContent !== label) line.firstElementChild.textContent = label;
}

function previewPlannerSlot(track, start, end) {
  const preview = track.querySelector('.planner-drop-preview');
  preview.style.top = (start * plannerHourHeight / 60) + 'px';
  preview.style.height = ((end - start) * plannerHourHeight / 60) + 'px';
  const entry = plannerFindBlock(plannerDrag?.block);
  const primary = entry?.primary || Boolean(plannerDrag?.task);
  const due = taskReminderTime({ plannedDate: $('#planner-date').value, reminderTime: appMinuteLabel24(start) });
  const now = Date.now();
  const reminder = due - (state.settings.taskReminderLead ?? 10) * 60000;
  preview.textContent = appMinuteLabel(start) + '–' + appMinuteLabel(end) + (primary ?
    (due <= now ? ' · Reminder time passed' : ' · Reminder ' + (reminder <= now ? 'now' :
      'at ' + appTimeFormatter({ month: 'short', day: 'numeric' }).format(reminder))) : '');
  preview.hidden = false;
}

function plannerDropSlot(track, y) {
  const { block, task, offset = 0 } = plannerDrag;
  const entry = plannerFindBlock(block);
  const duration = entry ? entry.end - entry.start : byId(state.quests, task)?.target ?? 30;
  const minutes = (y - track.getBoundingClientRect().top - offset) * 60 / plannerHourHeight;
  const snapped = Math.max(0, Math.min(1425, Math.round(minutes / 15) * 15));
  const start = entry ? Math.min(snapped, 1440 - duration) : snapped;
  return { start, end: Math.min(1440, start + duration) };
}

function addPlannerBlock(date, task, start, duration = 30) {
  const block = { id: id(), date, start, end: Math.min(1440, start + duration), ...(task ? { taskId: task.id } : {}) };
  (state.plannerBlocks ??= []).push(block);
  return block;
}

function plannerEditor(date, start, block, task, primary = false) {
  const begin = block?.start ?? start;
  const duration = block ? block.end - block.start : Math.min(1440 - begin, task?.target ?? 30);
  const name = task?.title ?? block?.title ?? '';
  openDialog(block ? 'Edit time block' : 'Add time block', `
    <label>Title<input name="title" value="${escapeHtml(name)}" maxlength="100" required ${task ? 'readonly' : 'autofocus'}></label>
    <label>Start time${appTimeInput('start', appMinuteLabel24(begin))}</label>
    <label>Duration (minutes)<input type="number" name="duration" min="1" max="1440" value="${duration}" required></label>
    ${task ? button('quest-details', 'Task Details', task.id) : ''}
    ${block ? button('planner-remove-block', 'Remove block', block.id) : ''}
    <p class="bad small" id="planner-error" role="status"></p>`, 'Save block', data => {
      const start = plannerMinutes(readAppTime(data.get('start')));
      const duration = Number(data.get('duration'));
      const title = data.get('title').trim();
      if (!title || !Number.isInteger(start) || !Number.isInteger(duration) || duration < 1 || start + duration > 1440) {
        $('#planner-error').textContent = 'Enter a title and a time block that ends by midnight.';
        return false;
      }
      if (primary && !block) { setPrimaryBlock(task, date, start, start + duration); return true; }
      const target = block ?? addPlannerBlock(date, task, start, duration);
      if (!task) target.title = title;
      const remember = block && rememberPlannerChange(block.primary ? task : null, block.primary ? null : block.id);
      savePlannerBlockPosition(target, start, start + duration);
      remember?.();
      return true;
    }, 'planner-block-editor');
}

function plannerAction(action, key, now) {
  const date = plannerDate ?? dateKey(now);
  if (action === 'planner-undo') {
    if (plannerUndo?.valid()) {
      plannerUndo.restore();
      plannerUndo = undefined;
      if (save()) notify('Planner change undone.');
      render(now);
    }
    return;
  }
  if (action === 'planner-add-block') return plannerEditor(date, key ? Number(key) : 540);
  if (action === 'planner-schedule') {
    const task = byId(state.quests, key);
    if (task && !task.completed) {
      const block = primaryPlannerBlock(task);
      const onDate = block?.date === date ? block : null;
      plannerEditor(date, onDate?.start ?? 540, onDate, task, true);
    }
  }
  if (action === 'planner-extra-block') {
    const task = byId(state.quests, key);
    if (task) plannerEditor(date, 540, null, task);
  }
  if (action === 'planner-unschedule') {
    const task = byId(state.quests, key);
    if (!task?.reminderTime) return;
    const remember = rememberPlannerChange(task);
    setTaskScheduleTime(task, '');
    remember();
    if (save()) notify('Task unscheduled and reminder canceled.');
    $('#dialog').close();
    render(now);
    return;
  }
  if (action === 'planner-edit-block' || action === 'planner-remove-block') {
    const block = plannerFindBlock(key);
    if (!block) return;
    if (action === 'planner-edit-block') return plannerEditor(date, block.start, block, byId(state.quests, block.taskId));
    const remember = rememberPlannerChange(block.primary ? byId(state.quests, block.taskId) : null, block.primary ? null : key);
    removePlannerBlock(block);
    remember();
    $('#dialog').close();
    save();
    render(now);
  }
  if (action === 'planner-commit' && date === dayInfo(state, now).key) moveQuest(key, 'today');
}

let plannerDrag;
let plannerResize;
boardView.addEventListener('dragstart', event => {
  const block = event.target.closest('[data-planner-block]');
  const task = event.target.closest('[data-planner-task]');
  if (!block && !task) return;
  if (plannerResize) { event.preventDefault(); return; }
  plannerDrag = block ? { block: block.dataset.plannerBlock, offset: event.clientY - block.getBoundingClientRect().top } : { task: task.dataset.plannerTask };
  if (block) $('.planner-unschedule-drop').hidden = false;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', 'Wayfarer planner');
});
boardView.addEventListener('dragend', () => {
  plannerDrag = undefined;
  const preview = $('.planner-drop-preview');
  if (preview) preview.hidden = true;
  const target = $('.planner-unschedule-drop');
  if (target) { target.hidden = true; target.classList.remove('is-over'); }
});
boardView.addEventListener('dragover', event => {
  const track = event.target.closest('.planner-track');
  if (!plannerDrag) return;
  const sidebar = event.target.closest('.planner-task-list');
  const target = $('.planner-unschedule-drop');
  if (target) target.classList.toggle('is-over', Boolean(sidebar && plannerDrag.block));
  if (!track) {
    const preview = $('.planner-drop-preview');
    if (preview) preview.hidden = true;
    if (sidebar && plannerDrag.block) event.preventDefault();
    return;
  }
  event.preventDefault();
  const { start, end } = plannerDropSlot(track, event.clientY);
  previewPlannerSlot(track, start, end);
});
boardView.addEventListener('drop', event => {
  const track = event.target.closest('.planner-track');
  if (!plannerDrag) return;
  if (plannerDrag.block && event.target.closest('.planner-task-list')) {
    event.preventDefault();
    const dragged = plannerFindBlock(plannerDrag.block);
    plannerDrag = undefined;
    if (!dragged) return;
    const remember = rememberPlannerChange(dragged.primary ? byId(state.quests, dragged.taskId) : null, dragged.primary ? null : dragged.id);
    removePlannerBlock(dragged);
    remember();
    if (save()) notify('Time block unscheduled.');
    render();
    return;
  }
  if (!track) return;
  event.preventDefault();
  const { block, task } = plannerDrag;
  const { start, end } = plannerDropSlot(track, event.clientY);
  plannerDrag = undefined;
  const entry = plannerFindBlock(block);
  if (entry) {
    const remember = rememberPlannerChange(entry.primary ? byId(state.quests, entry.taskId) : null, entry.primary ? null : entry.id);
    savePlannerBlockPosition(entry, start, end);
    remember();
  } else {
    const quest = byId(state.quests, task);
    if (!quest || quest.completed) return;
    const remember = rememberPlannerChange(quest);
    setPrimaryBlock(quest, plannerDate ?? dateKey(Date.now()), start, end);
    remember();
  }
  save();
  render();
});
boardView.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.target.closest('.planner-resize')) return;
  const element = event.target.closest('[data-planner-block]');
  const block = plannerFindBlock(element.dataset.plannerBlock);
  if (!block) return;
  event.preventDefault();
  plannerResize = { element, block, y: event.clientY, pointer: event.pointerId, end: block.end };
  boardView.setPointerCapture(event.pointerId);
});
boardView.addEventListener('pointermove', event => {
  if (plannerResize?.pointer !== event.pointerId) return;
  const { block, element, y } = plannerResize;
  const change = Math.round((event.clientY - y) * 4 / plannerHourHeight) * 15;
  plannerResize.end = Math.max(block.start + Math.min(15, block.end - block.start), Math.min(1440, block.end + change));
  element.style.height = ((plannerResize.end - block.start) * plannerHourHeight / 60) + 'px';
  element.dataset.compact = plannerResize.end - block.start < 30;
  element.querySelector('small').textContent = appMinuteLabel(block.start) + '–' + appMinuteLabel(plannerResize.end);
});
boardView.addEventListener('pointerup', event => {
  if (plannerResize?.pointer !== event.pointerId) return;
  const { block, end } = plannerResize;
  const remember = rememberPlannerChange(block.primary ? byId(state.quests, block.taskId) : null, block.primary ? null : block.id);
  savePlannerBlockPosition(block, block.start, end);
  remember();
  plannerResize = undefined;
  save();
  render();
});
boardView.addEventListener('lostpointercapture', () => {
  if (!plannerResize) return;
  plannerResize = undefined;
  render();
});
