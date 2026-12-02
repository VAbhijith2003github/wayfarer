const { dateKey } = require('./game');
function journalTaskDone(state, task, date) {
  if (task.completed && dateKey(task.completed) <= date) return true;
  const outcome = state.days?.[date]?.outcomes?.find(item => item.id === task.id);
  return outcome?.finished === true;
}
module.exports = { journalTaskDone };
