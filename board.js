'use strict';

const columns = [
  ['backlog', 'Backlog', 'Saved for another day'],
  ['today', 'Today', 'Committed to the current day'],
  ['progress', 'In progress', 'Work you have started'],
  ['done', 'Done', 'Completed tasks']
];

function questColumn(quest, todayIds) {
  if (quest.completed) return 'done';
  if (isFocusLocked(state, quest)) return 'progress';
  if (!todayIds.includes(quest.id)) return 'backlog';
  return quest.inProgress ? 'progress' : 'today';
}

const kanbanBatchSize = 5;
const kanbanLimits = new Map();

function orderedKanbanTasks(tasks, todayIds, column) {
  const order = state.kanbanOrder?.[column];
  const positions = new Map((Array.isArray(order) ? order : []).map((key, index) => [key, index]));
  return tasks.filter(task => questColumn(task, todayIds) === column).sort((a, b) => {
    const locked = Number(isFocusLocked(state, b)) - Number(isFocusLocked(state, a));
    const custom = (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity);
    return locked || custom || (column === 'done' ? b.completed - a.completed : 0);
  });
}

function reorderKanbanTask(key, column, anchor, after) {
  const todayIds = state.days[dayInfo(state, Date.now()).key]?.quests ?? [];
  const task = byId(state.quests, key);
  if (!task || isFocusLocked(state, task) || questColumn(task, todayIds) !== column) return;
  const order = orderedKanbanTasks(state.quests.filter(item => !item.deletedAt && !item.archivedAt), todayIds, column)
    .map(item => item.id).filter(id => id !== key);
  const index = order.indexOf(anchor);
  if (index < 0) return;
  order.splice(index + Number(after), 0, key);
  state.kanbanOrder = { ...state.kanbanOrder, [column]: order };
  save();
  render();
}

function questKanban(todayIds, day, now) {
  const selection = boardSelection(todayIds, day.key);
  return `<div class="kanban">${columns.map(([key, label, description]) => {
      const quests = orderedKanbanTasks(selection, todayIds, key);
      const limit = kanbanLimits.get(key) ?? kanbanBatchSize;
      const remaining = quests.length - limit;
      return `<section class="kanban-column card" data-column="${key}" aria-label="${label}">
        <div class="row between"><h2>${label}</h2><span class="kanban-count">${quests.length}</span></div>
        <p class="muted small">${description}</p>
        <div class="kanban-cards">${quests.slice(0, limit).map(quest => `<div class="kanban-card ${isFocusLocked(state, quest) ? 'focus-locked' : ''}" data-quest="${escapeHtml(quest.id)}">
          ${isFocusLocked(state, quest)
            ? `<div class="focus-lock">${state.timer.started === null ? 'Session paused' : 'Focusing'} · locked</div>`
            : '<div class="kanban-drag-handle" aria-hidden="true">⠿</div>'}
          ${questRow(quest, todayIds, now, true, true, true)}</div>`).join('')}
          ${key === 'done' ? (quests.length ? '' : '<p class="muted small kanban-empty">Finished tasks appear here</p>') :
            `<button type="button" class="kanban-add" data-action="new" data-id="${key}"><span aria-hidden="true">＋</span> Add task</button>`}
          ${remaining > 0 ? `<button type="button" class="kanban-more" data-kanban-more="${key}">
            <span>Show ${Math.min(remaining, kanbanBatchSize)} more</span><span class="muted">${limit} / ${quests.length}</span>
          </button>` : ''}
          ${Math.min(limit, quests.length) > kanbanBatchSize ?
            `<button type="button" class="kanban-more" data-kanban-less="${key}">Show less</button>` : ''}
        </div></section>`;
    }).join('')}</div>`;
}

function moveQuest(key, target) {
  const now = Date.now();
  refresh(now);
  const quest = byId(state.quests, key);
  if (!applyQuestStatus(quest, target, now)) return;
  save();
  render(now);
}

function applyQuestStatus(quest, target, now) {
  if (!quest || quest.deletedAt || quest.archivedAt || !columns.some(([column]) => column === target)) return false;
  if (state.timer?.shared && state.timer.quest === quest.id && target !== 'progress') {
    notify('Use Mark done or End session to finish the shared focus session first.');
    return false;
  }
  const key = quest.id;
  if (isFocusLocked(state, quest) && target !== 'progress') {
    notify('End the focus session or finish this task to move it.');
    return false;
  }
  const date = dayInfo(state, now).key;
  const day = state.days[date];
  if (questColumn(quest, day?.quests ?? []) === target) return true;
  if (quest.completed && undoCompletion(state, quest) === null) {
    notify('The task could not be reopened.');
    return false;
  }
  if (target === 'done') {
    complete(state, quest, now);
    notify('Task completed · +' + state.ledger.at(-1).amount + ' XP · ' + tierOf(xpTotal(state)).name);
  } else {
    if (target !== 'progress' && state.timer?.quest === key) {
      pause(state, now);
      state.timer = null;
    }
    if (target === 'backlog') {
      if (recurrence.isScheduledCommitment(state, quest, date)) quest.recurringCommitmentSkippedOn = date;
      if (day) day.quests = day.quests.filter(id => id !== key);
    } else commit(state, quest, now);
    quest.inProgress = target === 'progress';
  }
  return true;
}

const boardView = document.querySelector('#view');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function kanbanPositions() {
  if (reduceMotion.matches) return new Map();
  return new Map([...boardView.querySelectorAll('.kanban-card')].map(card =>
    [card.dataset.quest, card.getBoundingClientRect()]));
}

function settleKanbanMotion(previous) {
  if (!previous.size || reduceMotion.matches) return;
  const cards = [...boardView.querySelectorAll('.kanban-card')];
  const positions = cards.map(card => card.getBoundingClientRect());
  cards.forEach((card, index) => {
    const start = previous.get(card.dataset.quest);
    if (!start) return;
    const end = positions[index];
    const x = start.left - end.left, y = start.top - end.top;
    if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
    card.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }],
      { duration: 190, easing: 'cubic-bezier(.2,.7,.25,1)' });
  });
}

let cardDrag = null;
let scrollFrame = null;
let suppressBoardClickUntil = 0;

function clearDropTarget() {
  boardView.querySelectorAll('.drop-before, .drop-after').forEach(card => card.classList.remove('drop-before', 'drop-after'));
  boardView.querySelectorAll('.drop-target').forEach(column => column.classList.remove('drop-target'));
}

function dragColumn(x, y) {
  const column = document.elementFromPoint(x, y)?.closest('.kanban-column');
  return column && boardView.contains(column) ? column : null;
}

function kanbanInsertion(column, y) {
  if (column !== cardDrag.card.closest('.kanban-column')) return null;
  const cards = [...column.querySelectorAll('.kanban-card:not(.dragging)')];
  const next = cards.find(card => {
    const bounds = card.getBoundingClientRect();
    return y < bounds.top + bounds.height / 2;
  });
  const card = next ?? cards.at(-1);
  return card ? { card, after: !next } : null;
}

function highlightDragTarget() {
  clearDropTarget();
  const column = dragColumn(cardDrag.x, cardDrag.y);
  if (!column) return;
  column.classList.add('drop-target');
  const insertion = kanbanInsertion(column, cardDrag.y);
  if (insertion) insertion.card.classList.add(insertion.after ? 'drop-after' : 'drop-before');
}

function scrollDuringDrag() {
  if (!cardDrag?.active) return;
  const edge = 64;
  const distance = cardDrag.y < edge ? cardDrag.y - edge :
    cardDrag.y > innerHeight - edge ? cardDrag.y - (innerHeight - edge) : 0;
  if (distance) {
    window.scrollBy(0, Math.sign(distance) * Math.min(14, Math.abs(distance) / 4));
    highlightDragTarget();
  }
  scrollFrame = requestAnimationFrame(scrollDuringDrag);
}

function finishCardDrag() {
  if (!cardDrag) return;
  cardDrag.preview?.remove();
  cardDrag.card.classList.remove('dragging');
  if (boardView.hasPointerCapture(cardDrag.pointer)) boardView.releasePointerCapture(cardDrag.pointer);
  clearDropTarget();
  cancelAnimationFrame(scrollFrame);
  cardDrag = null;
}

boardView.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || cardDrag) return;
  const card = event.target.closest('.kanban-card');
  if (!card || event.target.closest('button,input,select,textarea,a,label')) return;
  if (isFocusLocked(state, byId(state.quests, card.dataset.quest))) {
    notify('End the focus session or finish this task to move it.');
    return;
  }
  cardDrag = {
    key: card.dataset.quest, card, pointer: event.pointerId,
    startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, active: false
  };
  boardView.setPointerCapture(event.pointerId);
  event.preventDefault();
});

boardView.addEventListener('pointermove', event => {
  if (!cardDrag || cardDrag.pointer !== event.pointerId) return;
  cardDrag.x = event.clientX;
  cardDrag.y = event.clientY;
  if (!cardDrag.active && Math.hypot(cardDrag.x - cardDrag.startX, cardDrag.y - cardDrag.startY) < 6) return;
  if (!cardDrag.active) {
    cardDrag.active = true;
    cardDrag.card.classList.add('dragging');
    const preview = cardDrag.preview = document.createElement('div');
    preview.className = 'kanban-drag-preview';
    preview.textContent = byId(state.quests, cardDrag.key).title;
    preview.style.width = cardDrag.card.getBoundingClientRect().width + 'px';
    document.body.append(preview);
    scrollFrame = requestAnimationFrame(scrollDuringDrag);
  }
  cardDrag.preview.style.left = Math.max(8, Math.min(cardDrag.x + 12, innerWidth - cardDrag.preview.offsetWidth - 8)) + 'px';
  cardDrag.preview.style.top = Math.max(8, Math.min(cardDrag.y + 12, innerHeight - cardDrag.preview.offsetHeight - 8)) + 'px';
  highlightDragTarget();
});

boardView.addEventListener('pointerup', event => {
  if (!cardDrag || cardDrag.pointer !== event.pointerId) return;
  const { key, active } = cardDrag;
  const column = active ? dragColumn(event.clientX, event.clientY) : null;
  const insertion = column ? kanbanInsertion(column, event.clientY) : null;
  const previous = column ? kanbanPositions() : new Map();
  finishCardDrag();
  if (!active) return;
  suppressBoardClickUntil = performance.now() + 300;
  if (insertion) reorderKanbanTask(key, column.dataset.column, insertion.card.dataset.quest, insertion.after);
  else if (column) moveQuest(key, column.dataset.column);
  settleKanbanMotion(previous);
});

boardView.addEventListener('pointercancel', finishCardDrag);
boardView.addEventListener('lostpointercapture', finishCardDrag);
boardView.addEventListener('dragstart', event => {
  if (event.target.closest('.kanban-card')) event.preventDefault();
});
boardView.addEventListener('click', event => {
  if (performance.now() < suppressBoardClickUntil) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);
boardView.addEventListener('click', event => {
  const button = event.target.closest('[data-kanban-more], [data-kanban-less]');
  if (!button) return;
  event.stopPropagation();
  const key = button.dataset.kanbanMore ?? button.dataset.kanbanLess;
  const column = `[data-column="${key}"]`;
  const stack = `${column} .kanban-cards`;
  const previousHeight = boardView.querySelector(stack).getBoundingClientRect().height;
  if (button.hasAttribute('data-kanban-less')) {
    const visible = boardView.querySelectorAll(`${column} .kanban-card`).length;
    kanbanLimits.set(key, Math.max(kanbanBatchSize, (Math.ceil(visible / kanbanBatchSize) - 1) * kanbanBatchSize));
    render();
    animateLayoutResize(boardView.querySelector(stack), previousHeight);
    (boardView.querySelector(`${column} [data-kanban-less]`) ??
      boardView.querySelector(`${column} [data-kanban-more]`))?.focus();
    return;
  }
  const limit = kanbanLimits.get(key) ?? kanbanBatchSize;
  kanbanLimits.set(key, limit + kanbanBatchSize);
  render();
  animateLayoutResize(boardView.querySelector(stack), previousHeight);
  const cards = boardView.querySelectorAll(`[data-column="${key}"] .kanban-card`);
  cards[limit]?.querySelector('button')?.focus();
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') finishCardDrag();
});







