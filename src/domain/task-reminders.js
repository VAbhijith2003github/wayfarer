'use strict';

function mentionedTaskTime(title, description) {
  const pattern = /(?:^|\s)@\s*(?:(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*(am|pm)\b|(2[0-3]|[01]?\d):([0-5]\d)(?![\d:]|\s*[ap]m\b))/i;
  const match = title.match(pattern) ?? description.match(pattern);
  if (!match) return '';
  const hour = match[3] ? Number(match[1]) % 12 + (match[3].toLowerCase() === 'pm' ? 12 : 0) : Number(match[4]);
  return String(hour).padStart(2, '0') + ':' + (match[2] ?? match[5] ?? '00');
}

function taskReminderTime(task) {
  if (!task.plannedDate || !task.reminderTime) return NaN;
  return +new Date(task.plannedDate + 'T' + task.reminderTime);
}

function dueTaskReminders(tasks, now, leadMinutes) {
  return tasks.filter(task => {
    if (task.completed || task.archivedAt || task.deletedAt || task.recurrenceHidden) return false;
    const due = taskReminderTime(task);
    return due > now && now >= due - leadMinutes * 60000 && task.reminderSentFor !== due;
  });
}

if (typeof module !== 'undefined') module.exports = { mentionedTaskTime, taskReminderTime, dueTaskReminders };
