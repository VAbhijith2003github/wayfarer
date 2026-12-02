import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { questCalendarMonth } from '../../domain/task-dates';
import { moveMonth } from '../../mobileViews';
import { Button, Card, TaskRows, Empty } from './ui';
import { styles, palette } from '../theme';
export function TaskCalendar({ data, tasks, today, onNew, onTimeline, ...actions }) {
  const [selected, setSelected] = useState(today), [month, setMonth] = useState(today.slice(0, 7));
  const scheduled = tasks.filter(q => q.plannedDate === selected);
  const changeMonth = delta => { const next = moveMonth(month, delta); setMonth(next); setSelected(next + '-01'); };
  return <><Card><Text style={styles.eyebrow}>TASK CALENDAR</Text><Text style={styles.cardTitle}>{new Date(month + '-01T12:00:00').toLocaleDateString([], { month: 'long', year: 'numeric' })}</Text>
    <View style={styles.between}><Button secondary label="‹" accessibilityLabel="Previous calendar month" onPress={() => changeMonth(-1)} /><Button secondary label="Today" onPress={() => { setMonth(today.slice(0, 7)); setSelected(today); }} /><Button secondary label="›" accessibilityLabel="Next calendar month" onPress={() => changeMonth(1)} /></View>
    <View style={{ flexDirection: 'row' }}>{['SUN','MON','TUE','WED','THU','FRI','SAT'].map(day => <Text key={day} style={[styles.muted, { width: '14.285%', textAlign: 'center', fontSize: 8 }]}>{day}</Text>)}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{questCalendarMonth(month).map(day => { const list = tasks.filter(q => q.plannedDate === day); return <Pressable key={day} accessibilityRole="button" accessibilityLabel={`${day}, ${list.length} ${list.length === 1 ? 'task' : 'tasks'}`} aria-pressed={day === selected} accessibilityState={{ selected: day === selected }} onPress={() => { setSelected(day); if (day.slice(0, 7) !== month) setMonth(day.slice(0, 7)); }} style={{ width: '14.285%', height: 70, borderWidth: 1, borderColor: day === selected ? palette.accent : palette.border, padding: 4, backgroundColor: day === selected ? palette.pale : palette.white, opacity: day.slice(0, 7) === month ? 1 : .45 }}><Text style={[styles.label, { fontSize: 11, textAlign: 'right' }]}>{Number(day.slice(-2))}</Text>{!!list.length && <><Text style={[styles.muted, { fontSize: 9, marginTop: 8 }]}>{list.length} {list.length === 1 ? 'task' : 'tasks'}</Text></>}</Pressable>; })}</View>
  </Card><Card title={new Date(selected + 'T12:00:00').toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}><View style={styles.wrap}><Button secondary label="Add task" onPress={() => onNew(selected)} /><Button secondary label="Open timeline" onPress={() => onTimeline(selected)} /></View>{scheduled.length ? <TaskRows tasks={scheduled} data={data} {...actions} /> : <Empty>No tasks scheduled for this day.</Empty>}</Card></>;
}
