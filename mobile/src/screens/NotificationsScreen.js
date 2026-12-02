import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Card, Button, Empty } from '../components/ui';
import { styles } from '../theme';
import { taskReminderTime } from '../../domain/task-reminders';
import { timeLabel } from '../components/mobile';
export function NotificationsScreen({ data, update, onTab }) {
  const [limit, setLimit] = useState(20), [upcomingLimit, setUpcomingLimit] = useState(20);
  const entries = [...(data.notifications || [])].sort((a, b) => b.at - a.at);
  const upcoming = data.quests.filter(q => !q.completed && !q.deletedAt && !q.archivedAt && !q.recurrenceHidden).map(q => ({ task: q, at: taskReminderTime(q) - (data.settings.taskReminderLead ?? 10) * 60000 })).filter(item => item.at > Date.now()).sort((a, b) => a.at - b.at);
  return <>
    <Card title="Upcoming reminders">{upcoming.slice(0, upcomingLimit).map(({ task, at }) => <View key={task.id} style={{ gap: 5, paddingVertical: 10, borderBottomWidth: 1, borderColor: styles.card.borderColor }}><Text style={styles.itemTitle}>{task.title}</Text><Text style={styles.muted}>Task · {task.plannedDate} at {timeLabel(task.reminderTime, data.settings.timeFormat)}</Text><Text style={styles.muted}>Reminder · {new Date(at).toLocaleString([], { hour12: data.settings.timeFormat === '12' })}</Text></View>)}{!upcoming.length && <Empty>No upcoming reminders.</Empty>}{upcomingLimit < upcoming.length && <Button secondary label={`Load 20 more reminders · ${upcoming.length - upcomingLimit} remaining`} onPress={() => setUpcomingLimit(upcomingLimit + 20)} />}</Card>
    <Text style={styles.cardTitle}>HISTORY</Text>
    <View style={styles.between}><Text style={[styles.muted, { flex: 1 }]}>{entries.filter(n => !n.read).length} unread</Text><Button secondary label="Mark all read" onPress={() => update(s => { for (const n of s.notifications || []) n.read = true; })} /></View>
    {entries.slice(0, limit).map((item, i) => <Card key={item.id || item.at + ':' + i}><View style={styles.between}><Text style={[styles.itemTitle, { flex: 1 }]}>{!item.read ? '● ' : ''}{item.title}</Text><Text style={[styles.muted, { fontSize: 10 }]}>{new Date(item.at).toLocaleString([], { hour12: data.settings.timeFormat === '12' })}</Text></View><Text style={styles.muted}>{item.body}</Text>
      {!item.read && <Button secondary label="Mark read" onPress={() => update(s => { const n = s.notifications.find(n => item.id ? n.id === item.id : n.at === item.at && n.title === item.title); if (n) n.read = true; })} />}
      {item.taskId && <Button label="Open tasks" secondary onPress={() => onTab('Tasks')} />}
    </Card>)}
    {!entries.length && <Card><Empty>Reminders and timer activity will appear here.</Empty></Card>}
    {limit < entries.length && <Button secondary label={`Load 20 more · ${entries.length - limit} remaining`} onPress={() => setLimit(limit + 20)} />}
  </>;
}
