'use strict';

let habitMonth = null;

function habitMonthInfo(month) {
  const date = new Date(month + '-01T12:00:00');
  const year = date.getFullYear();
  const number = date.getMonth();
  return {
    key: month,
    title: date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    days: new Date(year, number + 1, 0).getDate(),
    previous: dateKey(new Date(year, number - 1, 1, 12)).slice(0, 7),
    next: dateKey(new Date(year, number + 1, 1, 12)).slice(0, 7)
  };
}

function visibleHabits() {
  const month = habitMonth ?? dateKey(Date.now()).slice(0, 7);
  return state.habitMonths?.[month] ?? [];
}

function habitCheckCount(habit, month) {
  const days = habitMonthInfo(month).days;
  return Object.entries(habit.checked ?? {}).filter(([date, checked]) =>
    checked && date.startsWith(month + '-') && Number(date.slice(-2)) >= 1 && Number(date.slice(-2)) <= days).length;
}

function habitTotal(month) {
  return visibleHabits().reduce((total, habit) => total + habitCheckCount(habit, month), 0);
}

function habitTable(habits, days, today, info) {
  return `<div class="habits-scroll" role="region" aria-label="Daily habit checkmarks" tabindex="0">
    <table class="habits-table"><caption class="visually-hidden">${escapeHtml(info.title)} habit tracker</caption>
      <colgroup><col class="habit-name-col">${days.map(() => '<col class="habit-day-col">').join('')}<col class="habit-total-col"></colgroup>
      <thead><tr><th scope="col" class="habit-name-cell">Habit</th>
        ${days.map(date => `<th scope="col" class="${date === today ? 'habit-today' : ''}">${Number(date.slice(-2))}</th>`).join('')}
        <th scope="col">Total</th></tr></thead>
      <tbody>${habits.map(habit => `<tr data-habit-row="${escapeHtml(habit.id)}">
        <th scope="row" class="habit-name-cell"><div class="habit-name-content">
          <button type="button" class="habit-name" data-habit-action="rename" data-habit-id="${escapeHtml(habit.id)}" title="Rename habit">${escapeHtml(habit.name)}</button>
          <button type="button" class="habit-remove" data-habit-action="remove" data-habit-id="${escapeHtml(habit.id)}" aria-label="Remove ${escapeHtml(habit.name)}">×</button>
        </div></th>
        ${days.map(date => `<td class="${date === today ? 'habit-today' : ''}"><input type="checkbox" class="habit-check"
          data-habit-check="${escapeHtml(habit.id)}" data-day="${date}" aria-label="${escapeHtml(habit.name + ', ' + dayLabel(date))}"
          ${date > today ? 'disabled' : ''} ${habit.checked?.[date] ? 'checked' : ''}></td>`).join('')}
        <td class="habit-row-total">${habitCheckCount(habit, info.key)} / ${info.days}</td>
      </tr>`).join('')}</tbody>
    </table>
  </div>`;
}

function habitTracker() {
  const info = habitMonthInfo(habitMonth ?? dateKey(Date.now()).slice(0, 7));
  const habits = visibleHabits();
  const today = dateKey(Date.now());
  const previous = state.habitMonths?.[info.previous] ?? [];
  const days = Array.from({ length: info.days }, (_, index) => info.key + '-' + String(index + 1).padStart(2, '0'));
  const tableView = state.settings.habitView === 'table';
  const firstWeekday = new Date(info.key + '-01T12:00:00').getDay();
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    new Date(2024, 0, 7 + index).toLocaleDateString(undefined, { weekday: 'short' }));
  return heading('Consistency', 'Habit tracker', 'Track daily habits in a heatmap or a monthly table.') +
    `<section class="card habit-month">
      <div class="row between habit-month-header">
        <div><span class="eyebrow">Monthly habits</span><h2>${escapeHtml(info.title)}</h2>
          <p id="habit-month-summary" class="muted small">${habits.length} habits · ${habitTotal(info.key)} check-ins</p></div>
        <div class="actions">
          <div class="quest-view-switch" role="group" aria-label="Habit view">
            <button type="button" data-habit-action="heatmap" aria-pressed="${!tableView}">Heatmap</button>
            <button type="button" data-habit-action="table" aria-pressed="${tableView}">Table</button>
          </div>
          <button type="button" data-habit-action="previous" aria-label="Previous month" ${info.key === '1900-01' ? 'disabled' : ''}>‹</button>
          <label class="visually-hidden" for="habit-month-picker">Habit tracking month</label>
          <input id="habit-month-picker" type="month" min="1900-01" max="9999-12" value="${info.key}">
          <button type="button" data-habit-action="next" aria-label="Next month" ${info.key === '9999-12' ? 'disabled' : ''}>›</button>
          <button type="button" data-habit-action="current">This month</button>
        </div>
      </div>
      <div class="row between habit-month-tools"><span class="muted small">Completed +5 XP · Missed −5 XP at midnight.</span>
        <div class="actions">${previous.length ? '<button type="button" data-habit-action="copy">Use last month’s habits</button>' : ''}
          <button type="button" class="primary" data-habit-action="add">＋ Add habit</button></div></div>
      <div class="habit-view-window"><div class="habit-view-body">
      <p class="habit-xp-note muted small">${tableView ? 'Check or uncheck a day in the table.' : 'Select a square to check or uncheck a day. Weeks run down each column.'}</p>
      ${habits.length ? (tableView ? habitTable(habits, days, today, info) : `<div class="habit-heatmap-legend muted small" aria-label="Heatmap legend">
        <span><i></i> Unchecked</span><span><i class="heatmap-complete"></i> Completed</span>
        <span><i class="heatmap-future"></i> Upcoming</span><span><i class="heatmap-today"></i> Today</span>
      </div><div class="habit-heatmaps">
        ${habits.map(habit => `<section class="habit-heatmap-card" data-habit-row="${escapeHtml(habit.id)}">
          <div class="row between"><h3>${escapeHtml(habit.name)}</h3>
            <div class="actions">
              <button type="button" data-habit-action="rename" data-habit-id="${escapeHtml(habit.id)}">Rename</button>
              <button type="button" class="habit-remove" data-habit-action="remove" data-habit-id="${escapeHtml(habit.id)}" aria-label="Remove ${escapeHtml(habit.name)}">×</button>
            </div>
          </div>
          <p class="habit-row-total muted small">Check-ins: ${habitCheckCount(habit, info.key)}</p>
          <div class="habit-heatmap-grid" role="group" aria-label="${escapeHtml(habit.name)} heatmap">
            ${weekdays.map(label => `<span class="heatmap-weekday" aria-hidden="true">${escapeHtml(label)}</span>`).join('')}
            ${'<span aria-hidden="true"></span>'.repeat(firstWeekday)}
            ${days.map(date => {
              const label = escapeHtml(habit.name + ', ' + dayLabel(date) + ', ' + date.slice(0, 4));
              return `<label class="heatmap-day ${date === today ? 'heatmap-today' : ''}" title="${label}">
                <input type="checkbox" data-habit-check="${escapeHtml(habit.id)}" data-day="${date}" aria-label="${label}"
                  ${date > today ? 'disabled' : ''} ${habit.checked?.[date] ? 'checked' : ''}>
                <span aria-hidden="true">${Number(date.slice(-2))}</span>
              </label>`;
            }).join('')}
          </div>
        </section>`).join('')}
      </div>`)
      : `<div class="habit-empty"><span aria-hidden="true">○ ○ ○</span><h3>What would you like to make a habit?</h3><p class="muted">Add your first habit to start filling in the days of ${escapeHtml(info.title)}.</p>
          <button type="button" data-habit-action="add">Add your first habit</button></div>`}
      </div></div>
    </section>`;
}

function editHabit(existing) {
  const month = habitMonth ?? dateKey(Date.now()).slice(0, 7);
  openDialog(existing ? 'Rename habit' : 'Add a habit',
    `<p class="muted small">${escapeHtml(habitMonthInfo(month).title)}</p>
      <label>Habit name<input name="habit" maxlength="80" value="${escapeHtml(existing?.name)}" placeholder="For example, read for 15 minutes" required autofocus></label>`,
    existing ? 'Save habit' : 'Add habit', data => {
      const name = data.get('habit').trim();
      const habits = state.habitMonths?.[month] ?? [];
      if (!name || habits.some(habit => habit.id !== existing?.id && habit.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        notify('Enter a unique habit name for this month.');
        return false;
      }
      if (existing) {
        const rows = Object.values(state.habitMonths ?? {});
        const normalized = name.toLocaleLowerCase();
        if (rows.some(monthRows => monthRows.some(row => row.identityId === existing.identityId) &&
            monthRows.some(row => row.identityId !== existing.identityId && row.name.toLocaleLowerCase() === normalized))) {
          notify('This name is already used by another habit in its history.');
          return false;
        }
        for (const row of rows.flat()) {
          if (row.identityId === existing.identityId) row.name = name;
        }
      }
      else {
        state.habitMonths ??= {};
        state.habitMonths[month] ??= [];
        state.habitMonths[month].push({ id: id(), identityId: id(), name, checked: {}, xpStart: habitXPStart(month) });
      }
      return true;
    });
}

boardView.addEventListener('click', event => {
  const control = event.target.closest('[data-habit-action]');
  if (!control) return;
  const action = control.dataset.habitAction;
  if (action === 'heatmap' || action === 'table') {
    const current = state.settings.habitView ?? 'heatmap';
    if (action === current) return;
    const outgoing = boardView.querySelector('.habit-view-body:not(.task-view-outgoing)');
    state.settings.habitView = action;
    save();
    render();
    boardView.querySelector(`[data-habit-action="${action}"]`)?.focus({ preventScroll: true });
    swipeViews(outgoing, boardView.querySelector('.habit-view-window'), action === 'table' ? 1 : -1);
    return;
  }
  const info = habitMonthInfo(habitMonth ?? dateKey(Date.now()).slice(0, 7));
  const habit = visibleHabits().find(item => item.id === control.dataset.habitId);
  if (action === 'add') return editHabit();
  if (action === 'rename' && habit) return editHabit(habit);
  if (action === 'remove' && habit) {
    return openDialog('Remove this habit?',
      `<p>Remove <strong>${escapeHtml(habit.name)}</strong> and its checkmarks from ${escapeHtml(info.title)}?</p><p class="muted small">Today’s habit award is reversed. Earlier XP entries and focus history stay unchanged.</p>`,
      'Remove habit', () => {
        removeHabitTodayXP(state, info.key, habit.id);
        state.habitMonths[info.key] = state.habitMonths[info.key].filter(item => item.id !== habit.id);
        return true;
      });
  }
  if (action === 'copy') {
    const previous = state.habitMonths?.[info.previous] ?? [];
    state.habitMonths ??= {};
    const current = state.habitMonths[info.key] ??= [];
    const existing = new Set(current.map(item => item.name.toLocaleLowerCase()));
    const additions = previous.filter(item => !current.some(row => row.identityId === item.identityId) && !existing.has(item.name.toLocaleLowerCase()));
    current.push(...additions.map(item => ({ id: id(), identityId: item.identityId, name: item.name, checked: {}, xpStart: habitXPStart(info.key) })));
    save();
    notify(additions.length ? 'Habits copied with empty checkmarks.' : 'These habits are already in this month.');
    render();
    return;
  }
  if (action === 'previous') habitMonth = info.previous;
  if (action === 'next') habitMonth = info.next;
  if (action === 'current') habitMonth = dateKey(Date.now()).slice(0, 7);
  render();
});

boardView.addEventListener('change', event => {
  if (event.target.id === 'habit-month-picker') {
    if (!event.target.validity.valid || !/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) return;
    habitMonth = event.target.value;
    render();
    document.querySelector('#habit-month-picker').focus();
    return;
  }
  const key = event.target.dataset.habitCheck;
  if (!key) return;
  const month = habitMonth ?? dateKey(Date.now()).slice(0, 7);
  const habit = visibleHabits().find(item => item.id === key);
  const day = event.target.dataset.day;
  if (!habit || !day.startsWith(month + '-')) return;
  const before = xpTotal(state);
  if (!setHabitCheck(state, month, key, day, event.target.checked)) { event.target.checked = Boolean(habit.checked?.[day]); return; }
  const difference = xpTotal(state) - before;
  save();
  notify('Habit updated' + (difference ? ' · ' + (difference > 0 ? '+' : '') + difference + ' XP' : ''));
  event.target.closest('[data-habit-row]').querySelector('.habit-row-total').textContent =
    state.settings.habitView === 'table'
      ? habitCheckCount(habit, month) + ' / ' + habitMonthInfo(month).days
      : 'Check-ins: ' + habitCheckCount(habit, month);
  document.querySelector('#habit-month-summary').textContent =
    visibleHabits().length + ' habits · ' + habitTotal(month) + ' check-ins';
});


