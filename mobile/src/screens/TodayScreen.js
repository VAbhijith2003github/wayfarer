import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Button, Card, TaskRows, Stat, Field, displayDay } from '../components/ui';
import { Choice, EditorModal } from '../components/mobile';
import { dayHistory, pledgeTarget, savePledge, performanceSummary } from '../../features';
import { Picker } from '@react-native-picker/picker';
import { game, visibleTasks } from '../../workspace';
import { styles } from '../theme';
import { palette } from '../theme';
import { FocusTimerCard } from '../components/FocusTimerCard';
import { PledgeRing } from '../components/PledgeRing';
import { OverviewDetails } from '../components/OverviewDetails';

export function TodayScreen({ data, now, onNew, onTab, ...actions }) {
  const [goal, setGoal] = useState(null), [goalError, setGoalError] = useState(''), [allPlan, setAllPlan] = useState(false), [overviewDetails, setOverviewDetails] = useState(false);
  const width = useWindowDimensions().width, wide = width >= 700;
  const calendarDate = game.dateKey(now);
  const plan = game.dayInfo(data, now).key;
  const committed = new Set(data.days[plan]?.quests ?? []);
  const tasks = visibleTasks(data);
  const planned = tasks.filter(task => committed.has(task.id) || task.plannedDate === calendarDate);
  const focused = dayHistory(data, calendarDate)
    .reduce((total, session) => total + session.duration, 0);
  const checked = (data.habitMonths?.[calendarDate.slice(0, 7)] ?? []).filter(habit => habit.checked?.[calendarDate]).length;
  const done = tasks.filter(task => task.completed && game.dateKey(task.completed) === calendarDate).length;
  const target = pledgeTarget(data, calendarDate);
  const currentPledge = (data.focusPledges || []).filter(p=>p.from<=calendarDate).sort((a,b)=>a.from.localeCompare(b.from)).at(-1);
  const xp = game.xpTotal(data), tier = game.tierOf(xp), next = planned.find(q => !q.completed) || tasks.find(q => !q.completed);
  const [rules, setRules] = useState(false), [period, setPeriod] = useState('today');
  const pledgeFrom = period === 'today' ? calendarDate : period === 'month' ? calendarDate.slice(0, 7) + '-01' : (data.focusPledges || []).map(p => p.from).sort()[0] || calendarDate;
  const pledge = performanceSummary(data, pledgeFrom, calendarDate, '', calendarDate).pledge;
  const stat = (label, value, hint) => <Card><Text style={styles.eyebrow}>{label}</Text><Text style={[styles.title, { fontSize: 32 }]}>{value}</Text><Text style={styles.muted}>{hint}</Text></Card>;
  const progressCard = <Card><Text style={styles.eyebrow}>YOUR PROGRESS · TIER {tier.index + 1}</Text><Text style={styles.cardTitle}>{tier.name}</Text><Text style={styles.itemTitle}>{xp.toLocaleString()} XP</Text><Text style={styles.muted}>{tier.next ? `${tier.remaining} XP to ${tier.next.name}` : 'Highest tier'}</Text><View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: tier.progress }} style={{ height: 6, backgroundColor: palette.pale, borderRadius: 3 }}><View style={{ height: 6, width: `${tier.progress}%`, backgroundColor: palette.moss || palette.accent, borderRadius: 3 }} /></View><Button secondary label={rules ? '⌄ XP rules' : '▸ XP rules'} onPress={() => setRules(!rules)} />{rules && <Text style={styles.muted}>Finish a task: +20 XP. Finish below its estimate with focus logged: +5 bonus. Clear committed tasks: +10 XP. Missed commitment: −10 XP. Habit check-in: +5 XP; eligible miss: −5 XP.</Text>}</Card>;
  const orderedPlan = planned.slice().sort((a,b) => Number(!!a.completed) - Number(!!b.completed));
  return <>
    <View style={[styles.pageHeading, !wide && {marginTop:0,marginBottom:0}]}><Text style={styles.eyebrow}>{displayDay(plan).toUpperCase()}</Text>{wide && <Text accessibilityRole="header" style={[styles.title, { fontSize: 36 }]}>TODAY</Text>}</View>
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}><View style={{ flex: wide ? 2 : undefined }}><FocusTimerCard data={data} now={now} next={next} onNew={onNew} {...actions} /></View>{wide && <View style={{ flex: 1, gap: 14 }}>
      {stat('COMPLETED TODAY', done, 'Tasks finished')}
      {progressCard}
    </View>}</View>
    {!wide && <Card><View style={{ flexDirection: 'row', gap: 12 }}>{[[done,'TASKS DONE'],[Math.floor(focused / game.MINUTE)+' min','FOCUS TODAY'],[checked+' / '+(data.habitMonths?.[calendarDate.slice(0,7)] || []).length,'HABITS TODAY']].map(([value,label]) => <View key={label} style={{ flex: 1, gap: 6 }}><Text style={[styles.title,{fontSize:width<360?20:24}]}>{value}</Text><Text style={styles.eyebrow}>{label}</Text></View>)}</View></Card>}
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>{wide && <View style={{ flex: 1, gap: 14 }}>{stat('FOCUS TODAY', `${Math.floor(focused / game.MINUTE)} min`, 'Logged focus time')}{stat('HABITS TODAY', `${checked} / ${(data.habitMonths?.[calendarDate.slice(0, 7)] || []).length}`, 'Daily check-ins')}</View>}<View style={{ flex: wide ? 2 : undefined }}><Card>
      <View style={styles.between}><View style={{ flex: 1, gap: 7 }}><Text style={styles.eyebrow}>TODAY'S PLAN</Text><Text style={styles.cardTitle}>{planned.some(q => !q.completed) ? `${planned.filter(q => !q.completed).length} ${planned.filter(q => !q.completed).length === 1 ? 'task' : 'tasks'} remaining` : 'Plan your day'}</Text></View></View>
      <TaskRows tasks={wide || allPlan ? orderedPlan : orderedPlan.slice(0,2)} data={data} {...actions} />
      {!wide && orderedPlan.length > 2 && <Button secondary label={allPlan ? 'Show fewer tasks' : `Show all ${planned.length} tasks`} onPress={() => setAllPlan(!allPlan)} />}
      <View style={{flexDirection: 'row',gap:8}}><Button secondary style={{flex:1}} label="View tasks" onPress={() => onTab('Tasks')} /><Button secondary style={{flex:1}} label="＋ New task" onPress={() => onNew(calendarDate)} /></View>
    </Card></View></View>
    {!wide && progressCard}
    <Card title="Focus pledge"><Text style={styles.itemTitle}>{target ? `${target / game.MINUTE} min per focus day` : currentPledge?.minutes ? 'Rest day today' : 'No daily pledge'}</Text>
      <Picker accessibilityLabel="Pledge period" selectedValue={period} onValueChange={setPeriod} style={{ color: palette.ink, backgroundColor: palette.white }} dropdownIconColor={palette.ink}><Picker.Item label="Today" value="today" /><Picker.Item label="This month" value="month" /><Picker.Item label="Overall" value="overall" /></Picker>
      <View style={{flexDirection:'row',alignItems:'center',gap:16}}><PledgeRing value={pledge.pledged ? pledge.fulfilled / pledge.pledged * 100 : 0}/><View style={{flex:1,gap:8}}><Text style={styles.itemTitle}>{Math.floor(pledge.fulfilled / game.MINUTE)} min of {Math.floor(pledge.pledged / game.MINUTE)} min pledged</Text><Text style={styles.muted}>Each day counts up to its target. Breaks and rest days are excluded.</Text></View></View>
      <Button secondary label="Edit pledge" onPress={() => { setGoal({ minutes: String(currentPledge?.minutes ?? 0), schedule: Array.isArray(currentPledge?.days) ? 'custom' : currentPledge?.weekdaysOnly ? 'weekdays' : 'daily', days: currentPledge?.days ? [...currentPledge.days] : [1,2,3,4,5] }); setGoalError(''); }} />
    </Card>
    {!wide && <Button secondary label={overviewDetails ? 'Hide projects & performance' : 'Projects & performance'} onPress={() => setOverviewDetails(!overviewDetails)} />}
    {(wide || overviewDetails) && <OverviewDetails data={data} now={now} onNew={onNew} onTab={onTab} {...actions} />}
    <EditorModal visible={!!goal} title="Focus pledge" onClose={() => setGoal(null)}>{goal && <>
      <Field label="Minutes per day" value={goal.minutes} keyboardType="number-pad" onChangeText={minutes => setGoal({ ...goal, minutes })} />
      <Choice values={[['daily','Every day'],['weekdays','Weekdays'],['custom','Custom']]} value={goal.schedule} onChange={schedule=>{setGoal({...goal,schedule});setGoalError('');}}/>
      {goal.schedule==='custom'&&<View style={{gap:10}}><Text style={styles.label}>Focus days</Text><View style={{flexDirection:'row'}}>{[[1,'Mon','Monday'],[2,'Tue','Tuesday'],[3,'Wed','Wednesday'],[4,'Thu','Thursday'],[5,'Fri','Friday'],[6,'Sat','Saturday'],[0,'Sun','Sunday']].map(([day,label,name])=><Pressable key={day} accessibilityRole="button" accessibilityLabel={name} aria-pressed={goal.days.includes(day)} accessibilityState={{selected:goal.days.includes(day)}} hitSlop={4} style={({pressed})=>({flex:1,minWidth:36,minHeight:44,alignItems:'center',justifyContent:'center',opacity:pressed ? 0.65 : 1})} onPress={()=>{setGoal({...goal,days:goal.days.includes(day)?goal.days.filter(d=>d!==day):[...goal.days,day]});setGoalError('');}}><View style={{width:32,height:32,borderRadius:16,borderWidth:1,borderColor:goal.days.includes(day)?palette.accent:palette.border,backgroundColor:goal.days.includes(day)?palette.accent:'transparent',alignItems:'center',justifyContent:'center'}}><Text style={[styles.label,{fontSize:10,color:goal.days.includes(day)?palette.accentInk:palette.ink}]}>{label}</Text></View></Pressable>)}</View><Text style={styles.muted}>Unselected days are rest days.</Text></View>}
      <Text style={styles.muted}>Changes apply from today. Previous goals stay in history. Use 0 to turn off the goal.</Text>
      {!!goalError && <Text accessibilityRole="alert" style={styles.error}>{goalError}</Text>}
      <Button label="Save pledge" onPress={() => { try { actions.update(s => savePledge(s, calendarDate, goal.minutes, goal.schedule==='weekdays', goal.schedule==='custom'?goal.days:undefined)); setGoal(null); } catch (e) { setGoalError(e.message); } }} />
    </>}</EditorModal>
  </>;
}
