import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { game, visibleTasks, makeId } from '../../workspace';
import { dayBlocks, dayHistory, scheduleTask } from '../../features';
import { questCalendarMonth, questWeekDays, validQuestDate } from '../../domain/task-dates';
import { Card, Field, Button, DayPicker, Empty } from '../components/ui';
import { Choice, EditorModal, DateTimeField, timeLabel } from '../components/mobile';
import { styles, palette } from '../theme';
import { TimelineGrid } from '../components/TimelineGrid';

export function PlannerScreen({ data, today, update, onEdit, onNew, routeParams = {} }) {
  const [date, setDate] = useState(routeParams.date || today), [view, setView] = useState(routeParams.view || 'Day'), [draft, setDraft] = useState(null), [error, setError] = useState('');
  const matchesProject = taskId => !routeParams.project || data.quests.find(q => q.id === taskId)?.project === routeParams.project;
  const blocks = dayBlocks(data, date).filter(b => matchesProject(b.taskId)), tasks = visibleTasks(data).filter(q => !q.completed && matchesProject(q.id) && (q.plannedDate === date || data.days[date]?.quests.includes(q.id)));
  const waiting = tasks.filter(q => !blocks.some(b => b.taskId === q.id));
  const format = data.settings.timeFormat || '24';
  const label = minutes => timeLabel(`${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`, format);
  const open = block => { setError(''); setDraft(block ? { ...block, time: `${String(Math.floor(block.start / 60)).padStart(2, '0')}:${String(block.start % 60).padStart(2, '0')}`, duration: String(block.end - block.start) } : { date, time: '09:00', duration: '30', title: '', taskId: null }); };
  function save() {
    try {
      update(state => {
        if (draft.taskId && draft.primary) scheduleTask(state, draft.taskId, draft.date, draft.time, Number(draft.duration));
        else {
          const title = draft.title?.trim() || state.quests.find(q => q.id === draft.taskId)?.title;
          if (!validQuestDate(draft.date) || !/^\d\d:\d\d$/.test(draft.time) || !title) throw Error('Add a title, date and valid time.');
          const [h, m] = draft.time.split(':').map(Number), start = h * 60 + m, end = start + Number(draft.duration);
          if (h > 23 || m > 59 || !Number.isInteger(Number(draft.duration)) || !Number.isFinite(end) || end <= start || end > 1440) throw Error('Choose a block within this day, in whole minutes.');
          const list = state.plannerBlocks ??= [], old = list.find(b => b.id === draft.id);
          const block = { id: draft.id || makeId(), date: draft.date, title, taskId: draft.taskId || null, start, end };
          if (old) Object.assign(old, block); else list.push(block);
        }
      }); setDraft(null);
    } catch (e) { setError(e.message); }
  }
  return <>
    <Text style={styles.eyebrow}>DAILY PLANNER</Text>
    {view !== 'Month' && <Choice values={['Day', 'Week']} value={view} onChange={setView} />}
    <DayPicker day={date} onChange={setDate} today={today} step={view === 'Week' ? 7 : 1} />
    {view === 'Month' && <Card title="Calendar"><View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{questCalendarMonth(date.slice(0, 7)).map(day => <View key={day} style={{ width: '14.285%', padding: 2 }}><Button secondary={day !== date} label={`${Number(day.slice(-2))}${visibleTasks(data).some(q => q.plannedDate === day) ? ' ·' : ''}`} onPress={() => { setDate(day); setView('Day'); }} /></View>)}</View></Card>}
    {view === 'Week' ? <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>{questWeekDays(date).map(day => <View key={day} style={{ width: 330 }}><Card title={day}><TimelineGrid data={data} date={day} blocks={dayBlocks(data, day).filter(b => matchesProject(b.taskId))} project={routeParams.project} onEdit={open} onAdd={hour => { setError(''); setDraft({ date: day, time: String(hour).padStart(2, '0') + ':00', duration: '30', title: '', taskId: null }); }} /></Card></View>)}</ScrollView> : view === 'Day' && <>
      <Card title="Schedule">
        <Text style={styles.muted}>Planned blocks and logged focus</Text><Button secondary label="＋ Add block" onPress={() => open()} />
        <TimelineGrid key={date} data={data} date={date} blocks={blocks} project={routeParams.project} onEdit={open} onAdd={hour => { setError(''); setDraft({ date, time: String(hour).padStart(2, '0') + ':00', duration: '30', title: '', taskId: null }); }} />
      </Card>
      <Card title="Day tasks"><Text style={styles.label}>TO SCHEDULE</Text>{waiting.map(task => <View key={task.id} style={styles.between}><Text style={[styles.itemTitle, { flex: 1 }]}>{task.title}</Text><Button secondary label="Schedule" onPress={() => { setError(''); setDraft({ taskId: task.id, primary: true, date, time: '09:00', duration: String(task.target) }); }} /></View>)}
        {!waiting.length && <Empty>No tasks waiting for a time slot.</Empty>}<Button label="Add task" secondary onPress={() => onNew(date)} />
        <Text style={styles.label}>SCHEDULED</Text>{blocks.filter(b => b.taskId).map(b => <View key={b.id} style={{ gap: 6 }}><Text style={styles.itemTitle}>{data.quests.find(q => q.id === b.taskId)?.title}</Text><Text style={styles.muted}>{label(b.start)}–{label(b.end)}</Text><Button secondary label="Edit time" onPress={() => open(b)} /></View>)}
      </Card>
    </>}
    <EditorModal title={draft?.taskId ? 'Schedule task' : 'Time block'} visible={!!draft} onClose={() => setDraft(null)}>{draft && <>
      {!draft.taskId && <Field label="Block title" value={draft.title} onChangeText={title => setDraft({ ...draft, title })} />}
      {!draft.primary && <Choice values={[[null, 'Independent block'], ...visibleTasks(data).filter(q => !q.completed).slice(0, 100).map(q => [q.id, q.title])]} value={draft.taskId} onChange={taskId => setDraft({ ...draft, taskId })} />}
      <DateTimeField label="Date" value={draft.date} onChange={date => setDraft({ ...draft, date })} />
      <DateTimeField label="Time" mode="time" format={format} value={draft.time} onChange={time => setDraft({ ...draft, time })} />
      <Field label="Duration (minutes)" value={draft.duration} keyboardType="number-pad" onChangeText={duration => setDraft({ ...draft, duration })} />
      {!!error && <Text style={styles.error}>{error}</Text>}<Button label="Save schedule" onPress={save} />
      {draft.id && <Button label="Unschedule" secondary onPress={() => { update(state => { if (draft.primary) scheduleTask(state, draft.taskId, draft.date, ''); else state.plannerBlocks = state.plannerBlocks.filter(b => b.id !== draft.id); }); setDraft(null); }} />}
    </>}</EditorModal>
  </>;
}
