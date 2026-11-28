'use strict';

const dayStart = day => new Date(day + 'T00:00:00');

function advanceDay(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function focusReport(sessions, quests, from, through, project = '', sparse = false) {
  const start = dayStart(from);
  const end = advanceDay(dayStart(through), 1);
  const calendarDays = (Date.parse(through) - Date.parse(from)) / 86400000 + 1;
  if (!Number.isFinite(calendarDays) || calendarDays < 1) return null;
  const daily = new Map();
  const fromUTC = Date.parse(from);
  const byQuest = new Map(quests.map(quest => [quest.id, quest]));
  const tasks = new Map();
  let total = 0;
  let intervals = 0;
  for (const session of sessions) {
    if (session.mode !== 'focus') continue;
    const quest = byQuest.get(session.quest);
    const projectId = (Object.hasOwn(session, 'project') ? session.project : quest?.project) ?? null;
    if (project && projectId !== project) continue;
    const low = Math.max(+start, session.start);
    const high = Math.min(+end, session.start + session.duration);
    if (low >= high) continue;
    const duration = high - low;
    total += duration;
    intervals++;
    const key = JSON.stringify([session.quest ?? null, projectId]);
    const task = tasks.get(key) ?? { id: session.quest ?? null, title: quest?.title ?? 'Unassigned focus', project: projectId, duration: 0 };
    task.duration += duration;
    tasks.set(key, task);
    let day = new Date(low);
    day.setHours(0, 0, 0, 0);
    const calendarDate = new Date(0);
    calendarDate.setUTCFullYear(day.getFullYear(), day.getMonth(), day.getDate());
    let index = (+calendarDate - fromUTC) / 86400000;
    while (+day < high) {
      const next = advanceDay(day, 1);
      daily.set(index, (daily.get(index) ?? 0) + Math.min(high, +next) - Math.max(low, +day));
      day = next;
      index++;
    }
  }
  const buckets = sparse ? [] : Array.from({ length: calendarDays }, (_, index) => ({
    start: +advanceDay(start, index), end: +advanceDay(start, index + 1), duration: daily.get(index) ?? 0
  }));
  return { total, intervals, buckets, daily, start, dayCount: calendarDays,
    tasks: [...tasks.values()].sort((a, b) => b.duration - a.duration) };
}

const reportOptions = { day: 'Single day', week: 'Last 7 days', month: 'Last 30 days', custom: 'Custom range' };
let reportFilters = { preset: 'week', from: '', through: '', project: '' };

function durationLabel(duration) {
  if (duration > 0 && duration < 60000) return Math.floor(duration / 1000) + 's';
  const minutes = Math.floor(duration / 60000);
  return minutes >= 60 ? Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm' : minutes + 'm';
}

function activityChart(report, interactive = false) {
  if (interactive) {
    reportChartData = report;
    return `<div class="report-chart"><div class="report-chart-label" aria-live="polite" aria-atomic="true">
      <span data-chart-date>Explore the chart</span><strong data-chart-time></strong>
    </div><div class="report-chart-scroll" tabindex="0" role="group" aria-label="Daily focus chart. Use left and right arrow keys to explore days.">
      <div class="report-chart-track"><svg class="activity-chart" height="110" aria-hidden="true"></svg></div>
    </div></div>`;
  }
  const max = report.buckets.reduce((largest, bucket) => Math.max(largest, bucket.duration), 1);
  const slot = 600 / report.buckets.length;
  return `<svg class="activity-chart" viewBox="0 0 600 110" preserveAspectRatio="none" role="img" aria-label="Focus time across the selected dates">
    ${report.buckets.map((bucket, index) => chartBar(bucket.duration, index * slot, slot, max,
      `<title>${escapeHtml(dayLabel(dateKey(bucket.start)))} · ${durationLabel(bucket.duration)}</title>`)).join('')}</svg>`;
}

function chartBar(duration, x, slot, max, title = '') {
  const height = duration ? Math.max(3, duration / max * 100) : 2;
  return `<rect class="${duration ? 'activity-bar' : 'activity-zero'}" x="${x + slot * .13}" y="${106 - height}" width="${slot * .74}" height="${height}" rx="2">${title}</rect>`;
}

let reportChartData;
let reportChartObserver;
function mountReportChart() {
  reportChartObserver?.disconnect();
  const panel = boardView.querySelector('.report-chart-scroll');
  if (!panel) return;
  const report = reportChartData;
  const track = panel.firstElementChild;
  const svg = track.firstElementChild;
  const chart = panel.closest('.report-chart');
  const dateLabel = chart.querySelector('[data-chart-date]');
  const timeLabel = chart.querySelector('[data-chart-time]');
  const format = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const max = [...report.daily.values()].reduce((largest, duration) => Math.max(largest, duration), 1);
  let active = null;
  let hovered = null;
  let slot;
  let lastSlice;

  function show(index) {
    dateLabel.textContent = index === null ? 'Explore the chart' : format.format(advanceDay(report.start, index));
    timeLabel.textContent = index === null ? '' : durationLabel(report.daily.get(index) ?? 0);
  }

  function draw() {
    if (!panel.clientWidth) return;
    const width = Math.max(panel.clientWidth, Math.min(30000000, report.dayCount * 20));
    track.style.width = width + 'px';
    slot = width / report.dayCount;
    const first = Math.max(0, Math.floor(panel.scrollLeft / slot) - 4);
    const last = Math.min(report.dayCount, Math.ceil((panel.scrollLeft + panel.clientWidth) / slot) + 4);
    const slice = `${first}:${last}:${slot}:${active}`;
    if (slice === lastSlice) return;
    lastSlice = slice;
    svg.style.left = first * slot + 'px';
    svg.setAttribute('width', (last - first) * slot);
    window.wayfarerReact.render(svg, Array.from({ length: last - first }, (_, offset) => {
      const index = first + offset;
      const x = offset * slot;
      return `<g class="report-bucket${index === active ? ' report-bucket-active' : ''}" data-index="${index}">
        <rect class="report-bucket-hit" x="${x}" y="0" width="${slot}" height="110" rx="3"/>
        ${chartBar(report.daily.get(index) ?? 0, x, slot, max)}</g>`;
    }).join(''));
  }

  panel.addEventListener('scroll', draw, { passive: true });
  panel.addEventListener('pointermove', event => {
    const bucket = event.target.closest('.report-bucket');
    const index = bucket ? Number(bucket.dataset.index) : null;
    if (hovered !== index) {
      hovered = index;
      show(hovered ?? active);
    }
  });
  panel.addEventListener('pointerleave', () => {
    hovered = null;
    show(active);
  });
  panel.addEventListener('focus', () => {
    active = Math.min(report.dayCount - 1, Math.floor(panel.scrollLeft / slot));
    show(active);
    draw();
  });
  panel.addEventListener('blur', () => {
    active = null;
    show(hovered);
    draw();
  });
  panel.addEventListener('keydown', event => {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!delta && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    active = event.key === 'Home' ? 0 : event.key === 'End' ? report.dayCount - 1 :
      Math.max(0, Math.min(report.dayCount - 1, active + delta));
    if (active * slot < panel.scrollLeft) panel.scrollLeft = active * slot;
    if ((active + 1) * slot > panel.scrollLeft + panel.clientWidth) panel.scrollLeft = (active + 1) * slot - panel.clientWidth;
    show(active);
    draw();
  });
  draw();
  reportChartObserver = new ResizeObserver(draw);
  reportChartObserver.observe(panel);
}

function selectedReportRange(now = Date.now()) {
  const today = dateKey(now);
  const { preset, project } = reportFilters;
  const through = preset === 'day' ? reportFilters.from || today : preset === 'custom' ? reportFilters.through || today : today;
  const from = preset === 'week' || preset === 'month'
    ? dateKey(advanceDay(dayStart(today), preset === 'week' ? -6 : -29))
    : reportFilters.from || today;
  return { preset, project, from, through };
}

function chronicle() {
  const { preset, project, from, through } = selectedReportRange();
  const report = focusReport(state.sessions, state.quests, from, through, project, true);
  const options = Object.entries(reportOptions).map(([key, label]) =>
    `<option value="${key}" ${key === preset ? 'selected' : ''}>${label}</option>`).join('');
  return heading('Focus analytics', 'Reports', 'Explore how you spent your focus time.') +
    `<section class="card report-controls"><label>Time range<select data-report="preset">${options}</select></label>
      ${preset === 'day' || preset === 'custom' ? `<label>${preset === 'day' ? 'Day' : 'From'}<input type="date" data-report="from" value="${from}"></label>` : ''}
      ${preset === 'custom' ? `<label>Through<input type="date" data-report="through" value="${through}"></label>` : ''}
      <label>Project<select data-report="project"><option value="">All projects</option>
      ${state.projects.map(item => `<option value="${escapeHtml(item.id)}" ${item.id === project ? 'selected' : ''}>${escapeHtml(item.name)}</option>`).join('')}</select></label></section>
      ${report ? `<div class="report-metrics">
      <article class="card"><span class="eyebrow">Focus time</span><strong>${durationLabel(report.total)}</strong></article>
      <article class="card"><span class="eyebrow">Focus intervals</span><strong>${report.intervals}</strong></article>
      <article class="card"><span class="eyebrow">Tasks tracked</span><strong>${new Set(report.tasks.map(task => task.id)).size}</strong></article></div>
      <div class="grid"><article class="card"><div class="row between"><h2>Focus over time</h2><span class="muted small">Daily</span></div>
      ${activityChart(report, true)}<div class="row between muted small"><span>${from}</span><span>${through}</span></div>
      <p class="muted small">Logged focus only. Sessions that cross midnight count toward each day they overlap.</p></article>
      <article class="card"><h2>Time by task</h2>
      ${report.tasks.map(task => {
        const share = 100 * task.duration / report.total;
        return `<div class="task-time"><div class="row between"><span class="report-task-name">${escapeHtml(task.title)}</span><span class="report-task-duration">${durationLabel(task.duration)}</span></div>
          <div class="row between small muted"><span>${escapeHtml(byId(state.projects, task.project)?.name ?? 'No project')}</span><span>${share.toFixed(1)}%</span></div>
          <progress value="${share}" max="100" aria-label="Share of logged focus time"></progress></div>`;
      }).join('') || '<p class="muted">No focus time logged for this range and project.</p>'}</article></div>`
      : '<p class="bad">Choose an end date on or after the start date.</p>'}`;
}

if (typeof module !== 'undefined') {
  module.exports = { focusReport };
} else {
  boardView.addEventListener('change', event => {
    const field = event.target.dataset.report;
    if (!field || (event.target.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(event.target.value))) return;
    reportFilters[field] = event.target.value;
    render();
    document.querySelector(`[data-report="${field}"]`)?.focus();
  });
}
