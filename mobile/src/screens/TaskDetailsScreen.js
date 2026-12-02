import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { game } from '../../workspace';
import { deleteTask, archiveTask, restoreTask, scheduleTask, setStatus } from '../../features';
import { Card, Button, Empty } from '../components/ui';
import { EditorModal, timeLabel } from '../components/mobile';
import { confirmAction } from '../components/confirmAction';
import { styles, palette } from '../theme';
import { Picker } from '@react-native-picker/picker';
import { useScreenFooter } from '../components/ScreenFooter';
export function TaskDetailsScreen({ task, data, update, onEdit, onClose, onFocus }) {
  const [error, setError] = useState(''), [historyLimit, setHistoryLimit] = useState(20), [options,setOptions]=useState(false), [historyOpen,setHistoryOpen]=useState(false);
  useScreenFooter({kind:task&&!task.deletedAt?'task-details':null,layoutKey:task?.id+':'+task?.completed+':'+task?.archivedAt+':'+Boolean(data.timer),
    header:()=> <View style={{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,paddingVertical:6,backgroundColor:palette.white,borderBottomWidth:1,borderColor:palette.border}}><Button secondary label="‹" accessibilityLabel="Back to tasks" style={{minWidth:44,borderWidth:0}} onPress={onClose}/><Text style={[styles.label,{flex:1,fontSize:14}]}>Task details</Text><Pressable accessibilityRole="button" accessibilityLabel="Task options" onPress={()=>setOptions(true)} style={{minWidth:48,minHeight:52,alignItems:'center',justifyContent:'center'}}><Text style={[styles.muted,{fontSize:22}]}>⋯</Text></Pressable></View>,
    content:()=> <View style={{flexDirection:'row',gap:10,padding:14,borderTopWidth:1,borderColor:palette.border,backgroundColor:palette.paper}}>
      {task?.archivedAt?<Button label="Restore task" style={{flex:1,minHeight:52}} onPress={()=>run((s,q)=>restoreTask(s,q))}/>:<><Button secondary label="Edit task" style={{flex:1,minHeight:52}} onPress={()=>onEdit(task)}/>{!task?.completed&&<Button label="Focus" style={{flex:1,minHeight:52}} disabled={!!data.timer} onPress={()=>onFocus(task.id)}/>}</>}
    </View>
  });
  if (!task || task.deletedAt) return <Button label="Back to tasks" onPress={onClose} />;
  const today = game.dayInfo(data, Date.now()).key;
  const status = task.completed ? 'done' : data.days[today]?.quests.includes(task.id) ? task.inProgress ? 'progress' : 'today' : 'backlog';
  const reminder = task.plannedDate && task.reminderTime ? +new Date(task.plannedDate + 'T' + task.reminderTime) - (data.settings.taskReminderLead ?? 10) * 60000 : null;
  const run = async action => { try { await update((s, at) => action(s, s.quests.find(q => q.id === task.id), at)); setError(''); } catch (e) { setError(e.message); } };
  return <>
    <View style={{gap:18}}>
      <Text style={[styles.muted,{fontSize:12}]}>{data.projects.find(p=>p.id===task.project)?.name||'Unassigned'}</Text>
      <Text accessibilityRole="header" style={[styles.title,{fontSize:24,lineHeight:32,textTransform:'none'}]}>{task.title}</Text>
      {!!task.description&&<Text style={[styles.itemTitle,{fontSize:14,lineHeight:22}]}>{task.description}</Text>}
      <Card><Text style={styles.label}>Focus logged</Text><View style={{flexDirection:'row',alignItems:'baseline',gap:6}}><Text style={[styles.title,{fontSize:26}]}>{Math.floor(task.focus/60000)}</Text><Text style={styles.muted}>/ {task.target} minutes</Text></View><View style={{height:4,borderRadius:2,backgroundColor:palette.pale}}><View style={{height:4,borderRadius:2,backgroundColor:palette.accent,width:Math.min(100,Math.max(0,task.focus/(task.target*60000||1)*100))+'%'}}/></View></Card>
      <View style={{gap:8}}><Text style={styles.label}>Status</Text>{!task.archivedAt?<Picker accessibilityLabel="Task status" selectedValue={status} onValueChange={next=>run((s,q,at)=>setStatus(s,q,next,at))} style={{color:palette.ink,backgroundColor:palette.well,minHeight:52,borderWidth:1,borderColor:palette.border,borderRadius:8}} dropdownIconColor={palette.ink}><Picker.Item label="Backlog" value="backlog"/><Picker.Item label="Today" value="today"/><Picker.Item label="In progress" value="progress"/><Picker.Item label="Done" value="done"/></Picker>:<Text style={styles.muted}>Archived</Text>}</View>
      <Pressable accessibilityRole="button" accessibilityLabel="Edit task schedule" onPress={()=>onEdit(task)} style={{minHeight:56,paddingVertical:12,gap:6,borderTopWidth:1,borderBottomWidth:1,borderColor:palette.border}}><Text style={styles.label}>Scheduled time</Text><Text style={[styles.muted,{fontSize:13}]}>{task.plannedDate ? task.plannedDate+(task.reminderTime?' · '+timeLabel(task.reminderTime,data.settings.timeFormat):'') : 'Add a date & time'}</Text></Pressable>
      {!!reminder&&<View style={{gap:6}}><Text style={styles.label}>Reminder</Text><Text style={[styles.muted,{fontSize:13}]}>{task.archivedAt?'Paused while archived':new Date(reminder).toLocaleString([],{hour12:data.settings.timeFormat==='12'})}</Text></View>}
      {!!task.completed&&<View style={{gap:6}}><Text style={styles.label}>Completed</Text><Text style={[styles.muted,{fontSize:13}]}>{new Date(task.completed).toLocaleString([],{hour12:data.settings.timeFormat==='12'})}</Text></View>}
    </View>
    {!!error && <Text style={styles.error}>{error}</Text>}
    <Button secondary label={(historyOpen?'Hide':'Show')+' focus history · '+data.sessions.filter(s=>s.quest===task.id).length} onPress={()=>setHistoryOpen(!historyOpen)}/>
    {historyOpen && <Card title="Focus history">{!data.sessions.some(s=>s.quest===task.id) && <Empty>No focus sessions yet.</Empty>}{data.sessions.filter(s => s.quest === task.id).slice().reverse().slice(0, historyLimit).map((session, i) => <Text key={session.start + ':' + i} style={styles.muted}>{new Date(session.start).toLocaleString([], { hour12: data.settings.timeFormat === '12' })} · {Math.round(session.duration / 60000)} min · {session.mode}</Text>)}{data.sessions.filter(s => s.quest === task.id).length > historyLimit && <Button secondary label="More history" onPress={() => setHistoryLimit(historyLimit + 20)} />}</Card>}
    <EditorModal sheet title="Task options" visible={options} onClose={()=>setOptions(false)}>
      {!!task.reminderTime&&!task.archivedAt&&<Button secondary label="Unschedule" onPress={()=>{run((s,q)=>scheduleTask(s,q.id,q.plannedDate,''));setOptions(false);}}/>}
    {!task.archivedAt && !task.completed && <Button secondary label="Archive task" onPress={async () => { try { await update((s,at)=>archiveTask(s,s.quests.find(q=>q.id===task.id),at)); onClose(); } catch(e) { setError(e.message); } }} />}
    <Button secondary label="Delete task" textStyle={{color:palette.error}} onPress={async () => {
      if (!(await confirmAction('Delete this task?', 'The task will be removed from active views. Its recorded focus history stays available.', 'Delete task'))) return;
      try { await update((s,at)=>deleteTask(s,s.quests.find(q=>q.id===task.id),at)); onClose(); } catch(e) { setError(e.message); }
    }} />
    </EditorModal>
  </>;
}
