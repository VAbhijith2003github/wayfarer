const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value || '');
function validateSettings(draft) {
  const errors = {}, focus = Number(draft.focus), rest = Number(draft.rest), taskReminderLead = Number(draft.taskReminderLead ?? 10), reminderTime = draft.reminderTime ?? '09:00';
  if (!Number.isInteger(focus) || focus < 1 || focus > 120) errors.focus = 'Focus minutes must be a whole number from 1 to 120.';
  if (!Number.isInteger(rest) || rest < 1 || rest > 60) errors.rest = 'Break minutes must be a whole number from 1 to 60.';
  if (!validTime(draft.cutoff)) errors.cutoff = 'Daily commitment cutoff must be a time from 00:00 to 23:59 (HH:MM).';
  if (!validTime(reminderTime)) errors.reminderTime = 'Reminder time must be a time from 00:00 to 23:59 (HH:MM).';
  if (String(draft.taskReminderLead ?? 10).trim() === '' || !Number.isInteger(taskReminderLead) || taskReminderLead < 0 || taskReminderLead > 1440) errors.taskReminderLead = 'Reminder lead must be a whole number from 0 to 1440 minutes.';
  return { errors, value: { ...draft, focus, rest, taskReminderLead, reminderTime } };
}
// Store drafts in memory only. Merge changed fields over the latest saved settings.
function restoreSettingsDraft(saved, cached) {
  if (!cached) return { ...saved };
  const changes = Object.fromEntries(Object.entries(cached.draft).filter(([key,value]) => JSON.stringify(value) !== JSON.stringify(cached.base[key])));
  return { ...saved, ...changes };
}
module.exports = { validateSettings, restoreSettingsDraft };
