import React from 'react';
import { Text, View } from 'react-native';
import { habitPerformance, performanceSummary } from '../../features';
import { Card, Empty } from './ui';
import { styles, palette } from '../theme';
const percentage = (done, total) => total ? Math.round(done / total * 100) + '%' : '—';
function Bar({ value }) { return <View style={{ height: 6, backgroundColor: palette.pale, borderRadius: 3 }}><View style={{ height: 6, width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: palette.accent, borderRadius: 3 }} /></View>; }
export function FollowThroughReports({ data, from, through, project, today }) {
  const summary = performanceSummary(data, from, through, project, today), habits = project ? [] : habitPerformance(data, from, through, today);
  return <>
    <Card title="Task follow-through"><Text style={styles.title}>{percentage(summary.completed, summary.committed)}</Text><Text style={styles.itemTitle}>{summary.completed} of {summary.committed} commitments completed by cutoff</Text><Bar value={summary.committed ? summary.completed / summary.committed * 100 : 0} /><Text style={styles.muted}>Only days whose cutoff has passed count. Settled days keep their original project and completion outcome.</Text></Card>
    <Card title="Habit follow-through">{project ? <Empty>Habits belong to the whole workspace. Select All projects to see habit follow-through and streaks.</Empty> : <>
      <Text style={styles.muted}>Completed days in {from} – {through}. Today stays open until midnight.</Text>
      {!habits.length && <Empty>No habit history in this period.</Empty>}
      {habits.map(habit => <View key={habit.key} style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderColor: palette.border }}><View style={styles.between}><Text style={[styles.itemTitle, { flex: 1 }]}>{habit.name}</Text><Text style={styles.label}>{percentage(habit.kept, habit.eligible)}</Text></View><Bar value={habit.eligible ? habit.kept / habit.eligible * 100 : 0} /><Text style={styles.muted}>{habit.kept} / {habit.eligible} days kept</Text><View style={styles.wrap}><Text style={styles.muted}>{through < today ? 'Streak at period end' : 'Current streak'}: {habit.current} days</Text><Text style={styles.muted}>Longest: {habit.longest} days</Text><Text style={styles.muted}>Average: {habit.average.toFixed(1)} days</Text></View></View>)}
    </>}</Card>
    <Card title="Focus pledge">{summary.pledge ? <><Text style={styles.title}>{percentage(summary.pledge.fulfilled, summary.pledge.pledged)}</Text><Text style={styles.itemTitle}>{Math.floor(summary.pledge.fulfilled / 60000)} of {Math.floor(summary.pledge.pledged / 60000)} minutes fulfilled</Text><Bar value={summary.pledge.pledged ? summary.pledge.fulfilled / summary.pledge.pledged * 100 : 0} /><Text style={styles.muted}>Each day counts up to the goal in effect on that date. Rest days are excluded.</Text></> : <Empty>Focus pledges are workspace-wide. Select All projects to view them.</Empty>}</Card>
  </>;
}
