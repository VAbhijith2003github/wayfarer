'use strict';

const performanceFilters = { pledge: 'today', habit: '', project: '' };
const percent = (done, total) => total ? Math.round(100 * done / total) + '%' : '—';
const metricDate = (date, days) => dateKey(advanceDay(dayStart(date), days));

function focusPledgePlans(through) {
  return (Array.isArray(state.focusPledges) ? state.focusPledges : [])
    .filter(plan => plan && validQuestDate(plan.from) && plan.from <= through &&
      Number.isInteger(plan.minutes) && plan.minutes >= 0 && plan.minutes <= 1440)
    .sort((a, b) => a.from.localeCompare(b.from));
}

function focusPledgeTarget(plan, date) {
  const weekday = dayStart(date).getDay();
  return plan && (!plan.weekdaysOnly || (weekday !== 0 && weekday !== 6)) ? plan.minutes * MINUTE : 0;
}

function pledgeProgress(now, range) {
  const today = range && range.through < dateKey(now) ? range.through : dateKey(now);
  const plans = focusPledgePlans(today);
  const first = plans[0]?.from ?? today;
  const selectedStart = { today, month: today.slice(0, 7) + '-01', overall: first }[performanceFilters.pledge];
  const startDate = range?.from ?? selectedStart;
  const from = startDate < first ? first : startDate;
  const focused = new Map();
  for (const session of state.sessions) {
    if (session.mode !== 'focus') continue;
    let start = Math.max(session.start, +dayStart(from));
    const end = Math.min(now, +dayStart(metricDate(today, 1)), session.start + session.duration);
    while (start < end) {
      const key = dateKey(start);
      const next = Math.min(end, +dayStart(metricDate(key, 1)));
      focused.set(key, (focused.get(key) ?? 0) + next - start);
      start = next;
    }
  }
  let pledged = 0;
  let fulfilled = 0;
  let planIndex = 0;
  for (let key = from; key <= today; key = metricDate(key, 1)) {
    while (plans[planIndex + 1]?.from <= key) planIndex++;
    const target = focusPledgeTarget(plans[planIndex], key);
    pledged += target;
    fulfilled += Math.min(target, focused.get(key) ?? 0);
  }
  return { pledged, fulfilled, current: plans.at(-1) };
}

function habitPerformance(today, from = '', actualToday = today) {
  today = today < actualToday ? today : actualToday;
  const groups = new Map();
  for (const [month, habits] of Object.entries(state.habitMonths ?? {})) {
    const first = month + '-01';
    if (!validQuestDate(first) || first > today) continue;
    for (const habit of habits) {
      const key = habit.identityId ?? month + ':' + habit.id;
      const group = groups.get(key) ?? { name: habit.name, days: new Map() };
      const start = validQuestDate(habit.xpStart) && habit.xpStart > first ? habit.xpStart : first;
      for (let day = start; day.startsWith(month + '-') && day <= today; day = metricDate(day, 1)) {
        if (day < from) continue;
        group.days.set(day, Boolean(group.days.get(day) || habit.checked?.[day]));
      }
      groups.set(key, group);
    }
  }
  return [...groups].map(([key, {name, days}]) => {
    let kept = 0, eligible = 0, current = 0, totalRunDays = 0, runs = 0;
    let previous = null;
    for (const [day, checked] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
      if (day < actualToday) {
        eligible++;
        if (checked) kept++;
      }
      if (day === actualToday && !checked) continue;
      if (previous && metricDate(previous, 1) !== day) current = 0;
      previous = day;
      if (checked) {
        if (current === 0) runs++;
        current++;
        totalRunDays++;
      } else current = 0;
    }
    if (previous && previous < metricDate(today, -1)) current = 0;
    return { key, name, kept, eligible, current, totalRunDays, runs };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function followThrough(from, now, project, through = dateKey(now)) {
  const tasks = new Map(state.quests.map(task => [task.id, task]));
  let committed = 0;
  let finished = 0;
  for (const [date, day] of Object.entries(state.days)) {
    if (date < from || date > through || day.due > now) continue;
    if (Array.isArray(day.outcomes)) {
      const outcomes = day.outcomes.filter(item => item && (!project || item.project === project));
      committed += outcomes.length;
      finished += outcomes.filter(item => item.finished).length;
      continue;
    }
    for (const id of new Set(day.quests)) {
      const task = tasks.get(id);
      if (!task || task.deletedAt || (project && task.project !== project)) continue;
      committed++;
      if (task.completed && task.completed < day.due) finished++;
    }
  }
  return { committed, finished };
}

function performanceSelect(field, label, options) {
  return `<label>${label}<select data-performance="${field}">${options.map(([value, title]) =>
    `<option value="${escapeHtml(value)}" ${performanceFilters[field] === value ? 'selected' : ''}>${escapeHtml(title)}</option>`).join('')}</select></label>`;
}

function projectFocusChart(report) {
  if (!report.total) return '<p class="muted">No focus time logged in this period.</p>';
  const projects = new Map();
  const names = new Map(state.projects.map(project => [project.id, project.name]));
  for (const task of report.tasks) {
    const key = names.has(task.project) ? task.project : null;
    projects.set(key, (projects.get(key) ?? 0) + task.duration);
  }
  const slices = [...projects].sort((a, b) => b[1] - a[1]);
  const colors = ['#4585c5', '#2b9a82', '#dc8b37', '#a66bc4', '#d15f7a', '#758b45', '#7961cf', '#61838e'];
  let offset = 0;
  const arcs = slices.map(([id, time], index) => {
    const share = 100 * time / report.total;
    const color = colors[index % colors.length];
    const name = names.get(id) ?? 'Unassigned';
    const arc = `<circle cx="60" cy="60" r="43" pathLength="100" fill="none" stroke="${color}" stroke-width="9"
      stroke-dasharray="${share} ${100 - share}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)">
      <title>${escapeHtml(name)} · ${durationLabel(time)}</title></circle>`;
    offset += share;
    return { arc, color, name, time };
  });
  return `<div class="project-focus-chart">
    <div class="project-donut">
      <svg viewBox="0 0 120 120" role="img" aria-label="Focus time by project">
        ${arcs.map(item => item.arc).join('')}</svg>
      <div class="donut-center"><strong>${durationLabel(report.total)}</strong><small>Total focus</small></div>
    </div>
    <ul>${arcs.map(({color, name, time}) => `<li>
      <svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="${color}"/></svg>
      <span>${escapeHtml(name)}</span><strong>${durationLabel(time)}</strong>
      <small>${percent(time, report.total)}</small></li>`).join('')}</ul>
  </div>`;
}

function insightGauge(done, total, caption) {
  const share = total ? Math.max(0, Math.min(100, 100 * done / total)) : 0;
  return `<div class="insight-gauge">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle class="gauge-track" cx="50" cy="50" r="43"/>
      ${share ? `<circle class="gauge-fill" cx="50" cy="50" r="43" pathLength="100"
        stroke-dasharray="${share} 100" transform="rotate(-90 50 50)"/>` : ''}
    </svg>
    <div class="donut-center"><strong class="insight-value">${percent(done, total)}</strong><small>${caption}</small></div>
  </div>`;
}

function dashboardInsights(now, scope = 'all') {
  const range = scope === 'reports' ? selectedReportRange(now) : null;
  const today = range?.through ?? dateKey(now);
  const from = range?.from ?? metricDate(today, -29);
  const pledge = pledgeProgress(now, range);
  const habits = habitPerformance(today, range?.from, dateKey(now));
  const period = range ? from + ' – ' + today : 'Last 30 days';
  const selected = habits.filter(habit => !performanceFilters.habit || habit.key === performanceFilters.habit);
  const sum = field => selected.reduce((total, habit) => total + habit[field], 0);
  const runs = sum('runs');
  const taskRate = followThrough(from, now, range?.project ?? performanceFilters.project, today);
  const focus = focusReport(state.sessions, state.quests, from, today, range?.project ?? '', true) ?? { tasks: [], total: 0 };
  const plan = pledge.current;
  const target = plan?.minutes ? plan.minutes + ' min ' + (plan.weekdaysOnly ? 'on weekdays' : 'daily') : 'No active pledge';
  const pledgeCard = `<article class="card stack">
      <div class="row between"><h2>Focus pledge</h2>${button('focus-pledge', plan?.minutes ? 'Edit pledge' : 'Set pledge')}</div>
      <p class="muted small">${target}</p>
      ${range ? '<p class="muted small">All projects · ' + escapeHtml(period) + '</p>' : performanceSelect('pledge', 'Period', [['today','Today'],['month','This month'],['overall','Overall']])}
      ${insightGauge(pledge.fulfilled, pledge.pledged, 'Fulfilled')}
      <p class="muted small">${pledge.pledged ? durationLabel(pledge.fulfilled) + ' of ' + durationLabel(pledge.pledged) + ' pledged' : 'No focus time pledged for this period.'}</p>
      <p class="muted small">Each day counts up to its target. Breaks and rest days are excluded.</p>
    </article>
`;
  const reviewCards = `    <article class="card stack">
      <h2>Habit consistency</h2>${range ? '<p class="muted small">All projects · ' + escapeHtml(period) + '</p>' : ''}
      ${performanceSelect('habit', 'Habit', [['','All habits'], ...habits.map(habit => [habit.key, habit.name])])}
      <dl class="insight-stats">
        <div><dt>Days kept</dt><dd>${percent(sum('kept'), sum('eligible'))}</dd></div>
        <div><dt>Average streak</dt><dd>${runs ? (sum('totalRunDays') / runs).toFixed(1) + ' days' : '—'}</dd></div>
      </dl>
      <p class="muted small">${sum('kept')} of ${sum('eligible')} eligible check-ins across finished days.</p>
      <h3>Current streaks</h3>
      ${selected.length ? `<ul class="habit-streak-list">${selected.map(habit => `<li><span>${escapeHtml(habit.name)}</span><strong>${habit.current}d</strong></li>`).join('')}</ul>` : '<p class="muted">Add a habit to see its streak.</p>'}
    </article>
    <article class="card stack">
      <div><span class="eyebrow">${escapeHtml(period)}</span><h2>Task follow-through</h2></div>
      ${range ? '' : performanceSelect('project', 'Project', [['','All projects'], ...state.projects.map(project => [project.id, project.name])])}
      ${insightGauge(taskRate.finished, taskRate.committed, 'On time')}
      ${taskRate.committed ? `<div class="follow-through-breakdown">
        <div><span>On time</span><strong>${taskRate.finished}</strong></div>
        <div><span>Missed cutoff</span><strong>${taskRate.committed - taskRate.finished}</strong></div>
      </div>` : ''}
      <p class="muted small">${taskRate.committed ? taskRate.finished + ' of ' + taskRate.committed + ' commitments finished by cutoff' : 'No commitments with a passed cutoff in this period.'}</p>
    </article>
    <article class="card stack">
      <div><span class="eyebrow">${escapeHtml(period)}</span><h2>Focus by project</h2></div>
      ${projectFocusChart(focus)}
    </article>
`;
  return `<section class="dashboard-insights ${scope === 'overview' ? 'overview-pledge' : ''}" aria-label="Performance insights">
    ${pledgeCard}
    ${scope === 'overview' ? '' : reviewCards}
  </section>`;
}

function editFocusPledge(now) {
  const current = pledgeProgress(now).current;
  return openDialog('Daily focus pledge',
    `<p class="muted small">Changes start today. Set 0 to pause your pledge. Earlier targets stay in your history.</p>
    <label>Focus minutes per day<input type="number" name="minutes" min="0" max="1440" required value="${current?.minutes ?? 60}" autofocus></label>
    <label>Schedule<select name="schedule"><option value="daily">Every day</option><option value="weekdays" ${current?.weekdaysOnly ? 'selected' : ''}>Weekdays only</option></select></label>`,
    'Save pledge', (data, time) => {
      const minutes = Number(data.get('minutes'));
      if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) return false;
      const from = dateKey(time);
      const history = Array.isArray(state.focusPledges) ? state.focusPledges : [];
      state.focusPledges = [...history.filter(plan => plan?.from !== from),
        { from, minutes, weekdaysOnly: data.get('schedule') === 'weekdays' }];
      return true;
    });
}

boardView.addEventListener('change', event => {
  const field = event.target.dataset.performance;
  if (!Object.hasOwn(performanceFilters, field)) return;
  performanceFilters[field] = event.target.value;
  render();
  boardView.querySelector(`[data-performance="${field}"]`)?.focus();
});
