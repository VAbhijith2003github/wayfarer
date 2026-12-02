import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { restoreTask } from '../../features';
import { Button, Card, Empty, Field } from '../components/ui';
import { styles } from '../theme';

export function ArchivedTasks({ data, update, onEdit, onBack }) {
  const [query, setQuery] = useState(''), [limit, setLimit] = useState(20), [error, setError] = useState('');
  const tasks = data.quests.filter(q => q.archivedAt && !q.deletedAt && `${q.title} ${q.description || ''}`.toLowerCase().includes(query.toLowerCase())).sort((a,b) => b.archivedAt-a.archivedAt);
  return <><Button secondary label="Back to active tasks" onPress={onBack} /><Card title="Archived tasks"><Text style={styles.muted}>Archived tasks stay out of your plan and reminders. Restoring keeps their notes and focus history.</Text><Field label="Search archived tasks" value={query} onChangeText={value => { setQuery(value); setLimit(20); }} /><Text style={styles.muted}>{tasks.length} {tasks.length===1?'task':'tasks'}</Text>
    {tasks.slice(0,limit).map(task => <View key={task.id} style={styles.task}><Text style={styles.itemTitle}>{task.title}</Text><Text style={styles.muted}>{data.projects.find(p => p.id === task.project)?.name || 'Unassigned'}</Text><View style={styles.wrap}><Button secondary label="Details" onPress={() => onEdit(task)} /><Button label="Restore" onPress={() => { try { update(s => restoreTask(s,s.quests.find(q=>q.id===task.id))); setError(''); } catch(e) { setError(e.message); } }} /></View></View>)}
    {!tasks.length && <Empty>{query ? 'No archived tasks match your search.' : 'No archived tasks. Archive an unfinished task from its details.'}</Empty>}{tasks.length>limit && <Button secondary label="More archived tasks" onPress={()=>setLimit(limit+20)} />}{!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </Card></>;
}
