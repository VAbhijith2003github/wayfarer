import React, { useRef, useState } from 'react';
import { Text, View, ScrollView, useWindowDimensions } from 'react-native';
import { Button, Field, Card, TaskRows } from '../components/ui';
import { game, makeId, visibleTasks } from '../../workspace';
import { collapseRecurringTasks } from '../../domain/task-dates';
import { styles } from '../theme';
import { Choice, EditorModal } from '../components/mobile';
import { Picker } from '@react-native-picker/picker';
import { PlannerScreen } from './PlannerScreen';
import { RecurringScreen } from './RecurringScreen';
import { SlideTransition } from '../components/SlideTransition';
import { useScreenBack } from '../navigation/ScreenBack';
import { ArchivedTasks } from './ArchivedTasks';
import { SegmentedControl } from '../components/SegmentedControl';
import { TaskCalendar } from '../components/TaskCalendar';

export function TasksScreen({ data, onNew, onTab, routeParams = {}, ...actions }) {
  const [project, setProject] = useState(routeParams.project || null);
  const [filter, setFilter] = useState('All');
  const initialProject = data.projects.find(p => p.id === routeParams.project);
  const [newProject, setNewProject] = useState(routeParams.editProject ? initialProject?.name || '' : '');
  const wide = useWindowDimensions().width >= 700;
  const [view, changeView] = useState(wide ? 'Kanban' : 'List'), [query, setQuery] = useState(''), [limit, setLimit] = useState(30), [projectEditor, setProjectEditor] = useState(routeParams.newProject ? {} : routeParams.editProject ? initialProject : null), [recurring, setRecurring] = useState(false), [archived, setArchived] = useState(false);
  const viewHistory = useRef([]);
  const setView = next => { if (next !== view) viewHistory.current.push(view); changeView(next); };
  useScreenBack(() => {
    if (recurring) { setRecurring(false); return true; }
    if (archived) { setArchived(false); return true; }
    const previous = viewHistory.current.pop();
    if (previous) { changeView(previous); return true; }
    return false;
  });
  const day = game.dayInfo(data, actions.now).key;
  const [timelineDate, setTimelineDate] = useState(actions.today);
  const matchingTasks = (archived ? data.quests.filter(q => q.archivedAt && !q.deletedAt) : visibleTasks(data)).filter(task => (!project || task.project === project) &&
    (filter === 'All' || (filter === 'Done' ? task.completed : !task.completed)) && `${task.title} ${task.description || ''}`.toLowerCase().includes(query.toLowerCase()));
  const tasks = collapseRecurringTasks(matchingTasks, day, data.days[day]?.quests ?? [], data.timer?.quest);
  if (archived) return <ArchivedTasks data={data} update={actions.update} onEdit={actions.onEdit} onBack={() => setArchived(false)} />;
  return <>
    {!recurring && view !== 'Timeline' && <Field label="Search tasks" value={query} onChangeText={value => { setQuery(value); setLimit(30); }} />}
    <SegmentedControl values={['List', 'Kanban', 'Calendar', 'Timeline']} value={view} onChange={next => { setView(next); setRecurring(false); }} />
    <View style={styles.wrap}><Button secondary label={recurring ? 'Back to tasks' : 'Recurring tasks'} onPress={() => setRecurring(!recurring)} /><Button secondary label={archived ? 'Active tasks' : 'Archived tasks'} onPress={() => setArchived(!archived)} />{view !== 'Timeline' && <Text style={styles.muted}>{tasks.length} tasks</Text>}</View>
    {recurring ? <RecurringScreen data={data} onNew={onNew} {...actions} /> : <>
    <View style={styles.between}>{view !== 'Timeline' && <View style={{ flex: 1 }}><Picker accessibilityLabel="Filter by status" selectedValue={filter} onValueChange={setFilter} style={{ color: styles.itemTitle.color, backgroundColor: styles.card.backgroundColor }}><Picker.Item label="All statuses" value="All" /><Picker.Item label="Open" value="Open" /><Picker.Item label="Done" value="Done" /></Picker></View>}<View style={{ flex: 1 }}><Picker accessibilityLabel="Filter by project" selectedValue={project || ''} onValueChange={value => setProject(value || null)} style={{ color: styles.itemTitle.color, backgroundColor: styles.card.backgroundColor }}><Picker.Item label="All projects" value="" />{data.projects.filter(p => !p.deletedAt && !p.archivedAt).map(p => <Picker.Item key={p.id} label={p.name} value={p.id} />)}</Picker></View></View>
    <SlideTransition value={view} order={['List', 'Kanban', 'Calendar', 'Timeline']}>{view === 'Calendar' ? <TaskCalendar data={data} tasks={matchingTasks} today={actions.today} onNew={onNew} onTimeline={date => { setTimelineDate(date); setView('Timeline'); }} {...actions} /> : view === 'Timeline' ? <PlannerScreen key={timelineDate} data={data} today={actions.today} update={actions.update} onEdit={actions.onEdit} onNew={onNew} routeParams={{ view: 'Day', date: timelineDate, project }} /> : view === 'Kanban' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, alignItems: 'flex-start' }}>
      {[['backlog', 'Backlog'], ['today', 'Today'], ['progress', 'In progress'], ['done', 'Done']].map(([key, label]) => {
        const column = tasks.filter(task => { const committed = data.days[day]?.quests.includes(task.id); return (task.completed ? 'done' : committed ? task.inProgress ? 'progress' : 'today' : 'backlog') === key; });
        return <View key={key} style={{ width: 285, gap: 10 }}><Text style={styles.cardTitle}>{label} · {column.length}</Text><Card><TaskRows tasks={column.slice(0, limit)} data={data} {...actions} /></Card></View>;
      })}
    </ScrollView> : <Card title={`Tasks · ${tasks.length}`}><TaskRows tasks={tasks.slice(0, limit)} data={data} {...actions} /></Card>}</SlideTransition>
    {['Kanban', 'List'].includes(view) && tasks.length > limit && <Button secondary label="Load more tasks" onPress={() => setLimit(limit + 30)} />}
    {archived && <Card title="Restore archived tasks">{tasks.slice(0, limit).map(task => <Button key={task.id} secondary label={'Restore ' + task.title} onPress={() => actions.update(s => { delete s.quests.find(q => q.id === task.id).archivedAt; })} />)}</Card>}
    </>}
    <EditorModal title={projectEditor?.id ? 'Edit project' : 'New project'} visible={!!projectEditor} onClose={() => setProjectEditor(null)}>
      <Field label="Project name" value={newProject} onChangeText={setNewProject} maxLength={80} />
      <Button label="Save project" disabled={!newProject.trim()} onPress={() => {
        const name = newProject.trim();
        const matching = data.projects.find(item => !item.archivedAt && !item.deletedAt && item.name.toLowerCase() === name.toLowerCase());
        const id = projectEditor.id || matching?.id || makeId();
        actions.update((state, now) => { const old = state.projects.find(p => p.id === id); if (old) old.name = name; else state.projects.push({ id, name, created: now }); });
        setProject(id);
        setNewProject(''); setProjectEditor(null);
      }} />
      {projectEditor?.id && <Button secondary label="Archive project" onPress={() => { actions.update((s, at) => { s.projects.find(p => p.id === projectEditor.id).archivedAt = at; }); setProject(null); setProjectEditor(null); }} />}
    </EditorModal>
  </>;
}
