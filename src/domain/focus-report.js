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
    const task = tasks.get(key) ?? {
      id: session.quest ?? null,
      title: quest?.title ?? 'Unassigned focus',
      project: projectId,
      duration: 0
    };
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
  const buckets = sparse ? [] : Array.from({
    length: calendarDays
  }, (_, index) => ({
    start: +advanceDay(start, index),
    end: +advanceDay(start, index + 1),
    duration: daily.get(index) ?? 0
  }));
  return {
    total,
    intervals,
    buckets,
    daily,
    start,
    dayCount: calendarDays,
    tasks: [...tasks.values()].sort((a, b) => b.duration - a.duration)
  };
}
module.exports = { dayStart, advanceDay, focusReport };
