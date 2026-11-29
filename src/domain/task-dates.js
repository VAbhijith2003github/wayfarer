'use strict';
const { dateKey: questDateKey } = require('./game');
function validQuestDate(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value) && value >= '1900-01-01' && value <= '9999-12-31' && questDateKey(new Date(value + 'T12:00:00')) === value;
}
function questDisplayDate(data, quest) {
  if (validQuestDate(quest.plannedDate)) return quest.plannedDate;
  if (quest.completed) return questDateKey(quest.completed);
  return Object.keys(data.days ?? {}).filter(key => validQuestDate(key) && data.days[key].quests.includes(quest.id)).sort().at(-1) ?? '';
}
function shiftQuestDay(key, count) {
  const date = new Date(key + 'T12:00:00');
  date.setDate(date.getDate() + count);
  return questDateKey(date);
}
function questCalendarMonth(month) {
  const first = month + '-01';
  const date = new Date(first + 'T12:00:00');
  const start = shiftQuestDay(first, -date.getDay());
  return Array.from({
    length: 42
  }, (_, i) => shiftQuestDay(start, i));
}
function questWeekDays(day) {
  const offset = (new Date(day + 'T12:00:00').getDay() + 6) % 7;
  return Array.from({
    length: 7
  }, (_, i) => shiftQuestDay(day, -offset + i));
}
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
    if (!previous || priority < previous.priority || priority === previous.priority && (priority === 4 ? task.plannedDate < previous.task.plannedDate : priority === 6 ? task.completed > previous.task.completed : task.plannedDate > previous.task.plannedDate)) {
      representatives.set(task.recurrenceId, {
        task,
        priority
      });
    }
  }
  return tasks.filter(task => !task.recurrenceId || representatives.get(task.recurrenceId).task === task);
}
module.exports = { validQuestDate, questDisplayDate, shiftQuestDay, questCalendarMonth, questWeekDays, collapseRecurringTasks };
