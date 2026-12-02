import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Field, Card } from '../components/ui';
import { styles } from '../theme';
import { DateTimeField, timeLabel } from '../components/mobile';
import { validTime } from '../../features';
import { mentionedTaskTime } from '../../domain/task-reminders';

export function TaskEditor({ task, data, onSave, onCancel }) {
  const [draft, setDraft] = useState(task);
  const [error, setError] = useState('');
  const change = (key, value) => { setError(''); setDraft(previous => {
    const next = { ...previous, [key]: value };
    if (key === 'title' || key === 'description') {
      const before = mentionedTaskTime(previous.title, previous.description), after = mentionedTaskTime(next.title, next.description);
      if (before !== after) next.scheduledTime = after;
    }
    return next;
  }); };
  function submit() {
    try { onSave(draft); } catch (failure) { setError(failure.message); }
  }
  const scheduledTime = draft.scheduledTime ?? draft.reminderTime ?? '';
  return <Card title={draft.id ? 'Edit task' : 'New task'}>
    <Field label="Task name" value={draft.title} onChangeText={value => change('title', value)} maxLength={160} />
    <Field label="Notes" value={draft.description} onChangeText={value => change('description', value)} multiline />
    <DateTimeField label="Planned date" value={draft.plannedDate} onChange={value => change('plannedDate', value)} />
    <DateTimeField label="Scheduled time (optional)" mode="time" format={data.settings.timeFormat} value={draft.scheduledTime ?? draft.reminderTime ?? ''} onChange={value => change('scheduledTime', value)} />
    <Button label="Clear scheduled time and reminder" secondary onPress={() => change('scheduledTime', '')} />
    {!!scheduledTime && !validTime(scheduledTime) && <Text accessibilityRole="alert" style={styles.error}>Scheduled time must be between 00:00 and 23:59 (HH:MM).</Text>}
    {validTime(scheduledTime) && <Text style={styles.muted}>Scheduled at {timeLabel(draft.scheduledTime ?? draft.reminderTime, data.settings.timeFormat)} · Reminder {data.settings.taskReminderLead ?? 10} minutes before</Text>}
    <Field label="Focus target in minutes" value={draft.target} onChangeText={value => change('target', value)} keyboardType="number-pad" maxLength={4} />
    {!draft.id && <>
      <Text style={styles.label}>Repeat</Text>
      <View style={styles.wrap}>
        {Object.entries({ once: 'Never', daily: 'Daily', weekdays: 'Weekdays', weekly: 'Weekly', custom: 'Custom' }).map(([value, label]) =>
          <Button key={value} label={label} secondary={draft.cadence !== value} onPress={() => change('cadence', value)} />)}
      </View>
      {draft.cadence === 'custom' && <><View style={styles.wrap}>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((name, day) => <Button key={name} label={name} secondary={!(draft.weekdays || []).includes(day)} onPress={() => change('weekdays', (draft.weekdays || []).includes(day) ? draft.weekdays.filter(d => d !== day) : [...(draft.weekdays || []), day])} />)}</View><Field label="Every N weeks (1–8)" value={draft.interval || '1'} keyboardType="number-pad" onChangeText={value => change('interval', value)} /></>}
      {draft.cadence !== 'once' && <DateTimeField label="Repeat until (optional)" value={draft.endDate || ''} onChange={value => change('endDate', value)} />}
    </>}
    <Text style={styles.label}>Project</Text>
    <View style={styles.wrap}>
      <Button label="None" secondary={draft.project !== null} onPress={() => change('project', null)} />
      {data.projects.filter(item => !item.archivedAt && !item.deletedAt).map(item =>
        <Button key={item.id} label={item.name} secondary={draft.project !== item.id}
          onPress={() => change('project', item.id)} />)}
    </View>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <View style={styles.wrap}><Button label="Save task" onPress={submit} /><Button label="Cancel" secondary onPress={onCancel} /></View>
  </Card>;
}
