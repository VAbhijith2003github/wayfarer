import React, { useState } from 'react';
import { Text, View, ScrollView } from 'react-native';
import { focusReport } from '../../domain/focus-report';
import { shiftQuestDay, validQuestDate } from '../../domain/task-dates';
import { Card, Button, Empty } from '../components/ui';
import { Choice, DateTimeField } from '../components/mobile';
import { styles, palette } from '../theme';
import { Picker } from '@react-native-picker/picker';
import { reportChartWindow } from '../../mobileViews';
import { FollowThroughReports } from '../components/FollowThroughReports';
export function ReportsScreen({ data, today }) {
  const [from, setFrom] = useState(shiftQuestDay(today, -6)), [through, setThrough] = useState(today), [project, setProject] = useState(''), [page, setPage] = useState(0), [range, setRange] = useState('7');
  const valid = validQuestDate(from) && validQuestDate(through) && from <= through;
  const [taskLimit, setTaskLimit] = useState(15), [completionLimit, setCompletionLimit] = useState(15);
  const report = valid ? focusReport(data.sessions, data.quests, from, through, project, true) : null;
  const completed = data.quests.filter(q => !q.deletedAt && q.completed && (!project || q.project === project) && q.completed >= +new Date(from + 'T00:00:00') && q.completed < +new Date(shiftQuestDay(through, 1) + 'T00:00:00'));
  const duration = value => `${Math.floor(value / 3600000)}h ${Math.floor(value % 3600000 / 60000)}m`;
  const window = reportChartWindow(report?.dayCount || 0, page), offset = window.offset;
  const days = report ? Array.from({ length: window.count }, (_, i) => ({ date: shiftQuestDay(from, offset + i), value: report.daily.get(offset + i) || 0 })) : [];
  const max = Math.max(60000, ...(report?.daily.values() || []));
  return <>
    <Card><View style={{flexDirection: 'row',gap:12}}><View style={{flex:1,minWidth:0,gap:8}}><Text style={styles.label}>Time range</Text><Picker accessibilityLabel="Time range" selectedValue={range} onValueChange={value => { setRange(value); setPage(0); if (value !== 'custom') { setFrom(value === 'month' ? today.slice(0, 7) + '-01' : shiftQuestDay(today, -Number(value) + 1)); setThrough(today); } }} style={{ color: palette.ink, backgroundColor: palette.white }} dropdownIconColor={palette.ink}><Picker.Item label="Last 7 days" value="7" /><Picker.Item label="Last 30 days" value="30" /><Picker.Item label="This month" value="month" /><Picker.Item label="Custom" value="custom" /></Picker>
      </View><View style={{flex:1,minWidth:0,gap:8}}><Text style={styles.label}>Project</Text><Picker accessibilityLabel="Report project" selectedValue={project} onValueChange={setProject} style={{ color: palette.ink, backgroundColor: palette.white }} dropdownIconColor={palette.ink}><Picker.Item label="All projects" value="" />{data.projects.filter(p => !p.deletedAt).map(p => <Picker.Item key={p.id} label={p.name} value={p.id} />)}</Picker>
    </View></View>
      {range === 'custom' && <><DateTimeField label="From" value={from} onChange={value => { setFrom(value); setPage(0); }} /><DateTimeField label="Through" value={through} onChange={value => { setThrough(value); setPage(0); }} /></>}
    </Card>
    {!report ? <Text style={styles.error}>Choose a valid date range.</Text> : <>
      <Card><View style={{flexDirection:'row',gap:12}}>{[['FOCUS TIME', duration(report.total)], ['FOCUS INTERVALS', report.intervals], ['TASKS TRACKED', report.tasks.length]].map(([label,value])=><View key={label} style={{flex:1,minWidth:0,gap:8}}><Text style={[styles.eyebrow,{minHeight:22}]}>{label}</Text><Text style={[styles.title,{fontSize:24}]}>{value}</Text></View>)}</View></Card>
      <Card title="Focus over time"><Text style={styles.muted}>{days[0]?.date} – {days.at(-1)?.date}</Text><Text style={styles.muted}>{report.dayCount} days · Swipe the chart to see every date.</Text>{window.pages > 1 && <View style={styles.between}><Button label="Earlier" secondary disabled={page === 0} onPress={() => setPage(page - 1)} /><View style={{ flex: 1 }} /><Button label="Later" secondary disabled={page + 1 >= window.pages} onPress={() => setPage(page + 1)} /></View>}
        <ScrollView horizontal key={from + through} style={{flexGrow:0}}><View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', height: 155 }}>{days.map(day => <View key={day.date} testID={"focus-day-"+day.date} accessible accessibilityLabel={`${day.date}: ${Math.floor(day.value / 60000)} focus minutes`} style={{ width: 38, alignItems: 'center', gap: 5 }}><Text style={[styles.muted, { fontSize: 9 }]}>{Math.floor(day.value / 60000)}m</Text><View style={{ height: Math.max(3, 100 * day.value / max), width: 26, borderRadius: 5, backgroundColor: palette.accent }} /><Text style={[styles.muted, { fontSize: 9 }]}>{day.date.slice(5)}</Text></View>)}</View></ScrollView>
      </Card>
      <FollowThroughReports data={data} from={from} through={through} project={project} today={today} />
      <Card title="Projects worked on">{[...new Set(report.tasks.map(t => t.project))].map(id => <View key={id || 'none'} style={styles.between}><Text style={[styles.itemTitle, { flex: 1 }]}>{data.projects.find(p => p.id === id)?.name || 'Unassigned'}</Text><Text style={styles.muted}>{duration(report.tasks.filter(t => t.project === id).reduce((n, t) => n + t.duration, 0))}</Text></View>)}{!report.tasks.length && <Empty>No focus recorded in this period.</Empty>}</Card>
      <Card title="Task focus">{report.tasks.slice(0, taskLimit).map((task, i) => <View key={task.id + ':' + i} style={styles.between}><Text style={[styles.itemTitle, { flex: 1 }]}>{task.title}</Text><Text style={styles.muted}>{duration(task.duration)}</Text></View>)}{report.tasks.length > taskLimit && <Button secondary label="More task history" onPress={() => setTaskLimit(taskLimit + 15)} />}</Card>
      <Card title="Completed tasks">{completed.slice().sort((a,b) => b.completed - a.completed).slice(0, completionLimit).map(q => <Text key={q.id} style={styles.muted}>{q.title} · {new Date(q.completed).toLocaleString([], { hour12: data.settings.timeFormat === '12' })}</Text>)}{!completed.length && <Empty>No completions in this period.</Empty>}{completed.length > completionLimit && <Button secondary label="More completions" onPress={() => setCompletionLimit(completionLimit + 15)} />}</Card>
    </>}
  </>;
}
