import React, { useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { dayHistory } from '../../features';
import { timeLabel } from './mobile';
import { styles, palette } from '../theme';
export function TimelineGrid({ data, date, blocks, onEdit, onAdd, project }) {
  const ref = useRef(null), positioned = useRef(false), format = data.settings.timeFormat || '24';
  const viewportHeight = useRef(0), contentHeight = useRef(0);
  const label = minutes => timeLabel(`${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`, format);
  const history = dayHistory(data, date, project).map((session, i) => { const d = new Date(session.start), start = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; return { id: 'history:' + i, start, end: start + session.duration / 60000, title: data.quests.find(q => q.id === session.quest)?.title || 'Focus', history: true }; });
  const ends = [], entries = [...blocks, ...history].sort((a, b) => a.start - b.start).map(block => { let lane = ends.findIndex(end => end <= block.start); if (lane < 0) lane = ends.length; ends[lane] = Math.max(block.end, block.start + 44 * 60 / 64); return { ...block, lane }; });
  const lanes = Math.max(1, ends.length), canvasWidth = Math.max(285, 58 + lanes * 155);
  const position = () => { if (!positioned.current && viewportHeight.current > 0 && contentHeight.current >= 24 * 64) { positioned.current = true; requestAnimationFrame(() => ref.current?.scrollTo({ y: Math.max(0, Math.min(18 * 64, ((entries[0]?.start ?? 8 * 60) / 60 - 1) * 64)), animated: false })); } };
  return <ScrollView ref={ref} nestedScrollEnabled style={{ height: 460, maxHeight: 460, flexGrow: 0, borderWidth: 1, borderColor: palette.border, borderRadius: 8 }} onLayout={event => { viewportHeight.current = event.nativeEvent.layout.height; position(); }} onContentSizeChange={(_, height) => { contentHeight.current = height; position(); }}>
    <ScrollView horizontal nestedScrollEnabled style={{ height: 24 * 64, flexGrow: 0 }}><View style={{ height: 24 * 64, width: canvasWidth }}>
      {Array.from({ length: 24 }, (_, hour) => <View key={hour} style={{ position: 'absolute', top: hour * 64, height: 64, width: '100%', flexDirection: 'row', borderTopWidth: 1, borderColor: palette.border }}><Text style={[styles.muted, { width: 58, padding: 5, fontSize: 9 }]}>{label(hour * 60)}</Text><Pressable accessibilityRole="button" accessibilityLabel={'Add block at ' + label(hour * 60)} onPress={() => onAdd(hour)} style={{ flex: 1 }} /></View>)}
      {entries.map(block => <Pressable key={block.id} accessibilityRole={block.history ? 'text' : 'button'} accessibilityLabel={`${block.history ? 'Logged focus · ' : ''}${label(block.start)}–${label(block.end)} · ${block.title || data.quests.find(q => q.id === block.taskId)?.title}`} onPress={block.history ? undefined : () => onEdit(block)} style={{ position: 'absolute', top: block.start / 60 * 64, left: 60 + block.lane * ((canvasWidth - 62) / lanes), width: (canvasWidth - 62) / lanes - 4, minHeight: 42, height: Math.max(42, (block.end - block.start) / 60 * 64 - 2), padding: 6, borderLeftWidth: 3, borderColor: block.history ? palette.moss || palette.accent : palette.accent, backgroundColor: block.history ? palette.pale : palette.white, borderRadius: 5, gap: 2, overflow: 'hidden' }}><Text numberOfLines={1} style={[styles.muted, { fontSize: 8, lineHeight: 12 }]}>{block.history ? 'Focus · ' : ''}{label(block.start)}–{label(block.end)}</Text><Text numberOfLines={1} style={[styles.itemTitle, { fontSize: 10, lineHeight: 15 }]}>{block.title || data.quests.find(q => q.id === block.taskId)?.title}</Text></Pressable>)}
    </View></ScrollView>
  </ScrollView>;
}
