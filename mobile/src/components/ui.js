import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { styles, palette } from '../theme';
import { game } from '../../workspace';
import { shiftQuestDay } from '../../domain/task-dates';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useScreenBack } from '../navigation/ScreenBack';
import { ScaleReveal } from './ScaleReveal';
import { Button } from './FormControls';
import { EditorModal, timeLabel } from './mobile';

export { Button, Field } from './FormControls';

export function Card({ title, children }) {
  const Surface = palette.gradient ? LinearGradient : View;
  return <Surface {...(palette.gradient ? { colors: palette.gradient } : {})} style={styles.card}>
    {!!title && <Text accessibilityRole="header" style={styles.cardTitle}>{title}</Text>}
    {children}
  </Surface>;
}

export function Empty({ children }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function displayDay(day) {
  return new Date(day + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'long', month: 'short', day: 'numeric', year: 'numeric',
  });
}

export function DayPicker({ day, onChange, today, limitFuture = false, step = 1 }) {
  return <View style={styles.dateRow}>
    <Button label="‹" accessibilityLabel={step === 7 ? 'Previous week' : 'Previous day'} secondary onPress={() => onChange(shiftQuestDay(day, -step))} />
    <Text style={styles.date}>{displayDay(day)}</Text>
    <Button label="›" accessibilityLabel={step === 7 ? 'Next week' : 'Next day'} secondary disabled={limitFuture && day >= today} onPress={() => onChange(shiftQuestDay(day, step))} />
  </View>;
}

export function TaskRows({ tasks, data, update, onEdit, onFocus, onComplete }) {
  const [expandedId, setExpandedId] = useState(null);
  useScreenBack(() => { if (!expandedId || !tasks.some(task => task.id === expandedId)) return false; setExpandedId(null); return true; });
  if (!tasks.length) return <Empty>No tasks here yet.</Empty>;
  const selected = tasks.find(task => task.id === expandedId);
  const close = () => setExpandedId(null);
  return <>{tasks.map(task => {
    const project = data.projects.find(item => item.id === task.project);
    const checked = Boolean(task.completed);
    const expanded = expandedId === task.id;
    const metadata = [project?.name, `${Math.floor(task.focus / 60000)} min / ${task.target} min`, task.recurrenceId ? 'Recurring' : ''].filter(Boolean).join(' · ');
    return <View key={task.id} style={styles.task}>
      <Pressable accessibilityRole="button" accessibilityLabel={(expanded ? 'Hide actions for ' : 'Show actions for ') + task.title} accessibilityHint="Tap to show or hide task actions" accessibilityState={{ expanded }} aria-expanded={expanded}
        onPress={() => setExpandedId(expanded ? null : task.id)} style={{ width: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}><Text style={styles.itemTitle}>{checked ? '✓ ' : ''}{task.title}</Text>
        {!!metadata && <Text style={styles.muted}>{metadata}</Text>}</View>
        <Ionicons name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={16} color={palette.muted} style={{ opacity: .7 }} accessible={false} aria-hidden />
      </Pressable>
    </View>;
  })}{selected && <EditorModal sheet title={selected.title} visible onClose={close}><ScaleReveal style={{ gap: 14 }}>
    <Text style={styles.muted}>{data.projects.find(p => p.id === selected.project)?.name || 'Unassigned'} · {selected.target} min target</Text>
    {!!selected.reminderTime && <Text style={styles.muted}>Scheduled: {selected.plannedDate || 'Today'} · {timeLabel(selected.reminderTime, data.settings.timeFormat)}</Text>}
    {!selected.completed && <><Button label="Focus" disabled={Boolean(data.timer)} onPress={() => { close(); onFocus(selected.id); }} /><Button secondary label="Mark done" onPress={() => { close(); if (onComplete) onComplete(selected.id); else update((state, now) => game.complete(state, state.quests.find(q => q.id === selected.id), now)); }} /></>}
    <Button secondary label="Details" onPress={() => { close(); onEdit(selected); }} />
  </ScaleReveal></EditorModal>}</>;
}

export function Stat({ value, label }) {
  return <View><Text style={styles.statValue}>{value}</Text><Text style={styles.heroDate}>{label}</Text></View>;
}

export function formatTimer(ms) {
  const seconds = Math.ceil(ms / 1000);
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
