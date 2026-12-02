import React, { useState } from 'react';
import { Text, View } from 'react-native';
import recurrence from '../../domain/recurrence';
import { updateRecurrence } from '../../features';
import { Card, Button, Field, Empty } from '../components/ui';
import { Choice, DateTimeField, EditorModal, timeLabel } from '../components/mobile';
import { styles } from '../theme';
export function RecurringScreen({ data, update, onNew, today }) {
  const [draft, setDraft] = useState(null), [error, setError] = useState('');
  return <>
    <Button label="New recurring task" onPress={() => onNew(today, null, true)} />
    {(data.recurringQuests || []).map(rule => <Card key={rule.id} title={rule.title}>
      <Text style={styles.muted}>{rule.active ? 'Active' : 'Paused'} · {rule.cadence} · {rule.startDate}{rule.endDate ? ' → ' + rule.endDate : ''}{rule.reminderTime ? ' · ' + timeLabel(rule.reminderTime, data.settings.timeFormat) : ''}</Text>
      <View style={styles.wrap}><Button secondary label={rule.active ? 'Pause repeats' : 'Resume repeats'} onPress={() => update((s, at) => recurrence.setActive(s, s.recurringQuests.find(r => r.id === rule.id), !rule.active, at))} /><Button secondary label="Edit schedule" onPress={() => { setError(''); setDraft({ ...rule, weekdays: rule.weekdays || [], interval: String(rule.interval || 1), endDate: rule.endDate || '' }); }} /></View>
    </Card>)}
    {!data.recurringQuests?.length && <Card><Empty>No recurring tasks yet.</Empty></Card>}
    <EditorModal visible={!!draft} title="Recurring schedule" onClose={() => setDraft(null)}>{draft && <>
      <Text style={styles.muted}>Changes apply to upcoming, untouched occurrences. Started and completed tasks stay in history.</Text>
      <DateTimeField label="Start date" value={draft.startDate} onChange={startDate => setDraft({ ...draft, startDate })} />
      <DateTimeField label="End date (optional)" value={draft.endDate} onChange={endDate => setDraft({ ...draft, endDate })} />
      <Button label="No end date" secondary onPress={() => setDraft({ ...draft, endDate: '' })} />
      <Choice values={['daily', 'weekdays', 'weekly', 'custom']} value={draft.cadence} onChange={cadence => setDraft({ ...draft, cadence })} />
      {draft.cadence === 'custom' && <><View style={styles.wrap}>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((name, d) => <Button key={name} label={name} secondary={!draft.weekdays.includes(d)} onPress={() => setDraft({ ...draft, weekdays: draft.weekdays.includes(d) ? draft.weekdays.filter(x => x !== d) : [...draft.weekdays, d] })} />)}</View><Field label="Repeat every N weeks (1–8)" keyboardType="number-pad" value={draft.interval} onChangeText={interval => setDraft({ ...draft, interval })} /></>}
      {!!error && <Text style={styles.error}>{error}</Text>}<Button label="Save recurring schedule" onPress={() => { try { if (!(Number(draft.interval) >= 1 && Number(draft.interval) <= 8)) throw Error('Choose an interval from 1 to 8 weeks.'); update((s, at) => updateRecurrence(s, s.recurringQuests.find(r => r.id === draft.id), draft, at)); setDraft(null); } catch (e) { setError(e.message); } }} />
    </>}</EditorModal>
  </>;
}
