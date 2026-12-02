import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { shiftQuestDay } from '../../domain/task-dates';
import { Button, Card } from './ui';
import { styles, palette } from '../theme';
export function JournalCalendar({ data, selected, onSelect, today, onOpen }) {
  const month = selected.slice(0, 7), first = month + '-01', start = shiftQuestDay(first, -new Date(first + 'T12:00:00').getDay());
  const shiftMonth = delta => { const date = new Date(first + 'T12:00:00'); date.setMonth(date.getMonth() + delta); onSelect(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`); };
  return <Card><Text style={styles.eyebrow}>JOURNAL CALENDAR</Text><Text style={styles.cardTitle}>{new Date(first + 'T12:00:00').toLocaleDateString([], { month: 'long', year: 'numeric' })}</Text><View style={styles.wrap}><Button secondary label="‹" accessibilityLabel="Previous journal month" onPress={() => shiftMonth(-1)} /><Button secondary label="Today" onPress={() => onSelect(today)} /><Button secondary label="›" accessibilityLabel="Next journal month" onPress={() => shiftMonth(1)} /></View>
    <View style={{ flexDirection: 'row' }}>{['SUN','MON','TUE','WED','THU','FRI','SAT'].map(day => <Text key={day} style={[styles.muted, { width: '14.285%', textAlign: 'center', fontSize: 8 }]}>{day}</Text>)}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{Array.from({ length: 42 }, (_, i) => { const day = shiftQuestDay(start, i), hasEntry = data.journal[day] || data.journalBlocks?.[day]?.length || data.journalTitles?.[day]; return <Pressable key={day} accessibilityRole="button" accessibilityLabel={`${day}${hasEntry ? ', journal entry' : ''}`} aria-pressed={day === selected} accessibilityState={{ selected: day === selected }} onPress={() => onSelect(day)} style={{ width: '14.285%', minHeight: 70, padding: 5, borderWidth: 1, borderColor: day === selected ? palette.accent : palette.border, backgroundColor: day === selected ? palette.pale : palette.white, opacity: day.slice(0, 7) === month ? 1 : .5 }}><Text style={[styles.label, { fontSize: 10, textAlign: 'right', color: day === today ? palette.accent : palette.ink }]}>{Number(day.slice(-2))}</Text>{!!hasEntry && <Text numberOfLines={2} style={[styles.muted, { fontSize: 7, lineHeight: 12, marginTop: 7 }]}>{data.journalTitles?.[day] || '• Entry'}</Text>}</Pressable>; })}</View>
    <Text style={styles.label}>{new Date(selected + 'T12:00:00').toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</Text><Text style={styles.muted}>{data.journalTitles?.[selected] || (data.journal[selected] || data.journalBlocks?.[selected]?.length ? 'Journal entry' : 'No entry yet')}</Text><Button label="Open page" onPress={onOpen} />
  </Card>;
}
