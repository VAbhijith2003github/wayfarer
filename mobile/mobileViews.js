const { questCalendarMonth, validQuestDate } = require('./domain/task-dates');
const CLOCK_MODES = ['Clock', 'Timer', 'Stopwatch', 'Alarms'];
function moveMonth(month, delta) {
  if (!validQuestDate(month + '-01') || !Number.isInteger(delta)) throw Error('Choose a valid month.');
  const date = new Date(month + '-01T12:00:00'); date.setMonth(date.getMonth() + delta);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
function habitMonthCells(month) {
  return questCalendarMonth(month).map(date => date.startsWith(month + '-') ? date : null);
}
function clockPage(offset, width) {
  return width > 0 && Number.isFinite(offset) ? Math.max(0, Math.min(CLOCK_MODES.length - 1, Math.round(offset / width))) : 0;
}
function reportChartWindow(dayCount, page = 0) {
  const size = 90, pages = Math.max(1, Math.ceil(dayCount / size));
  const offset = Math.min(Math.max(0, page), pages - 1) * size;
  return { offset, count: Math.max(0, Math.min(size, dayCount - offset)), pages };
}
module.exports = { CLOCK_MODES, moveMonth, habitMonthCells, clockPage, reportChartWindow };
