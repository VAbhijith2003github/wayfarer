import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Button, Field, Card, Empty } from '../components/ui';
import { game, makeId } from '../../workspace';
import { shiftQuestDay } from '../../domain/task-dates';
import { useScreenBack } from '../navigation/ScreenBack';
import { moveMonth, habitMonthCells } from '../../mobileViews';
import { styles, palette } from '../theme';
import { EditorModal } from '../components/mobile';
import { confirmAction } from '../components/confirmAction';
import { SegmentedControl } from '../components/SegmentedControl';

export function HabitsScreen({ data, update, today }) {
  const width=useWindowDimensions().width;
  const [monthly,setMonthly]=useState(width>=700);
  const [selectedMonth,setSelectedMonth]=useState(null), [draft,setDraft]=useState(null), [calendar,setCalendar]=useState(null), [page,setPage]=useState(0);
  const month=selectedMonth||today.slice(0,7), habits=data.habitMonths?.[month]||[];
  const view=data.settings.habitView==='table'?'Table':'Heatmap';
  const cells=habitMonthCells(month), dates=cells.filter(Boolean), previous=data.habitMonths?.[moveMonth(month,-1)]||[];
  const canCopy=previous.some(item=>!habits.some(h=>h.identityId===item.identityId));
  const count=h=>Object.entries(h.checked||{}).filter(([day,yes])=>yes&&day.startsWith(month+'-')).length;
  const toggle=(habit,date)=>update((s,at)=>game.setHabitCheck(s,date.slice(0,7),habit.id,date,!habit.checked?.[date],at));
  const span=Math.max(3,Math.min(7,Math.floor((width-72-96)/40)));
  const activePage=Math.min(page,Math.ceil(dates.length/span)-1), visibleDates=dates.slice(activePage*span,(activePage+1)*span);
  const changeMonth=next=>{setSelectedMonth(next);setPage(0);setCalendar(null);};
  const selected=habits.find(h=>h.id===calendar);
  const cell=(habit,date,number=false)=><Pressable key={date} accessibilityRole="checkbox" aria-checked={!!habit.checked?.[date]} accessibilityLabel={`${habit.name}, ${date}`} accessibilityState={{checked:!!habit.checked?.[date],disabled:date>today}} disabled={date>today} onPress={()=>toggle(habit,date)} style={{height:40,width:'100%',borderWidth:date===today?2:1,borderColor:date===today?palette.accent:palette.border,borderRadius:6,alignItems:'center',justifyContent:'center',backgroundColor:habit.checked?.[date]?palette.accent:palette.well,opacity:date>today?.4:1}}><Text style={[styles.label,{color:habit.checked?.[date]?palette.accentInk:palette.ink,fontSize:11}]}>{number?Number(date.slice(-2)):habit.checked?.[date]?'✓':'·'}</Text></Pressable>;
  function save(){ const name=draft.name.trim();if(!name)return;update((s,at)=>{const rows=((s.habitMonths??={})[month]??=[]);if(draft.id){const row=rows.find(h=>h.id===draft.id);if(row)row.name=name;}else{const id=makeId();rows.push({id,identityId:month+':'+id,name,checked:{},xpStart:game.habitXPStart(month,at)});}});setDraft(null); }
  useScreenBack(() => { if (monthly && width<700) { setMonthly(false); return true; } return false; });
  const todayHabits=data.habitMonths?.[today.slice(0,7)]||[];
  return <>
    {width<700 && <SegmentedControl values={['Today','Month']} value={monthly?'Month':'Today'} onChange={value=>setMonthly(value==='Month')}/>}
    {!monthly && <>
      <Card><Text style={styles.cardTitle}>{todayHabits.filter(h=>h.checked?.[today]).length} / {todayHabits.length} habits today</Text><Text style={styles.muted}>{new Date(today+'T12:00:00').toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'})}</Text>
        <View style={{flexDirection:'row',gap:6}}>{Array.from({length:7},(_,i)=>{const day=shiftQuestDay(today,i-6);return <View key={day} style={{flex:1,gap:6,alignItems:'center',paddingVertical:8,borderRadius:8,backgroundColor:day===today?palette.pale:'transparent',borderWidth:1,borderColor:day===today?palette.border:'transparent'}}><Text style={styles.muted}>{new Date(day+'T12:00:00').toLocaleDateString([],{weekday:'narrow'})}</Text><Text style={styles.label}>{Number(day.slice(-2))}</Text></View>;})}</View>
      </Card>
      <Card title="Today's habits">{!todayHabits.length && <Empty>No habits yet. Add one to get started.</Empty>}{todayHabits.map(h=><View key={h.id} style={{flexDirection:'row',gap:12,alignItems:'center',minHeight:68,borderBottomWidth:1,borderColor:palette.border,paddingVertical:12}}><Pressable accessibilityRole="button" accessibilityLabel={'View check-ins for '+h.name} onPress={()=>{setSelectedMonth(null);setCalendar(h.id);}} style={{flex:1,minHeight:44,gap:6,justifyContent:'center'}}><Text style={styles.itemTitle}>{h.name}</Text><Text style={styles.muted}>{h.checked?.[today]?'Checked today':'Not checked today'}</Text></Pressable><View style={{width:44}}>{cell(h,today)}</View></View>)}
        <Button secondary label="＋ Add habit" onPress={()=>{setSelectedMonth(null);setDraft({name:''});}}/>
      </Card>
    </>}
    {monthly && <><Card><Text style={styles.eyebrow}>MONTHLY HABITS</Text><Text style={styles.cardTitle}>{new Date(month+'-01T12:00:00').toLocaleDateString([],{month:'long',year:'numeric'}).toUpperCase()}</Text>
      <SegmentedControl values={['Heatmap','Table']} value={view} onChange={value=>update(s=>{s.settings.habitView=value.toLowerCase();})}/>
      <View style={[styles.between,{gap:6}]}><Button secondary label="‹" accessibilityLabel="Previous month" onPress={()=>changeMonth(moveMonth(month,-1))}/><Button secondary label="This month" style={{flex:1,minWidth:0,paddingHorizontal:2}} onPress={()=>changeMonth(null)}/><Button secondary label="›" accessibilityLabel="Next month" disabled={month>=today.slice(0,7)} onPress={()=>changeMonth(moveMonth(month,1))}/><Button label="＋" accessibilityLabel="Add habit" onPress={()=>setDraft({name:''})}/></View>
      <Text style={styles.muted}>{habits.length} habits · {habits.reduce((n,h)=>n+count(h),0)} check-ins · +5 / −5 XP</Text>
      {canCopy&&<Button secondary label="Use last month's habits" onPress={()=>update((s,at)=>{const rows=((s.habitMonths??={})[month]??=[]);for(const h of previous)if(!rows.some(row=>row.identityId===h.identityId))rows.push({id:makeId(),identityId:h.identityId,name:h.name,checked:{},xpStart:game.habitXPStart(month,at)});})}/>}
    </Card>
    {!habits.length?<Card><Empty>No habits for this month yet.</Empty></Card>:view==='Heatmap'?<Card title="Monthly overview"><Text style={styles.muted}>Each square is a day. Tap a habit for its calendar.</Text>
      {habits.map(h=><View key={h.id} style={{flexDirection:'row',gap:10,alignItems:'center',borderTopWidth:1,borderColor:palette.border,paddingVertical:8}}><Pressable accessibilityRole="button" accessibilityLabel={'View check-ins for '+h.name} onPress={()=>setCalendar(h.id)} style={{flex:1,minHeight:44,gap:6,justifyContent:'center'}}><View style={styles.between}><Text style={[styles.itemTitle,{flex:1}]}>{h.name}</Text><Text style={styles.muted}>{count(h)}/{dates.length} ›</Text></View><View style={{flexDirection:'row',gap:1}}>{dates.map(date=><View key={date} style={{flex:1,height:8,borderRadius:1,backgroundColor:h.checked?.[date]?palette.accent:palette.pale,borderWidth:date===today?1:0,borderColor:palette.accent,opacity:date>today?.4:1}}/>)}</View></Pressable>{month===today.slice(0,7)&&<View style={{width:44}}>{cell(h,today)}</View>}</View>)}
      {month===today.slice(0,7)&&<Text style={styles.muted}>The checkboxes on the right mark today.</Text>}
    </Card>:<Card title="Habit table"><View style={styles.between}><Button secondary label="‹" accessibilityLabel="Previous habit dates" disabled={activePage===0} onPress={()=>setPage(activePage-1)}/><Text style={[styles.muted,{flex:1,textAlign:'center'}]}>Days {Number(visibleDates[0]?.slice(-2))}–{Number(visibleDates.at(-1)?.slice(-2))} of {dates.length}</Text><Button secondary label="›" accessibilityLabel="Next habit dates" disabled={(activePage+1)*span>=dates.length} onPress={()=>setPage(activePage+1)}/></View>
      <View style={{flexDirection:'row',alignItems:'center',gap:2}}><Text style={[styles.label,{width:96}]}>Habit</Text>{visibleDates.map(date=><View key={date} style={{flex:1,alignItems:'center'}}><Text style={styles.label}>{Number(date.slice(-2))}</Text><Text style={[styles.muted,{fontSize:8}]}>{new Date(date+'T12:00:00').toLocaleDateString([],{weekday:'short'})}</Text></View>)}</View>
      {habits.map(h=><View key={h.id} style={{flexDirection:'row',gap:2,alignItems:'center',minHeight:48,borderTopWidth:1,borderColor:palette.border}}><Pressable accessibilityRole="button" accessibilityLabel={'View check-ins for '+h.name} onPress={()=>setCalendar(h.id)} style={{width:96,paddingRight:6,minHeight:44,justifyContent:'center'}}><Text numberOfLines={2} style={[styles.itemTitle,{fontSize:11}]}>{h.name}</Text></Pressable>{visibleDates.map(date=><View key={date} style={{flex:1}}>{cell(h,date)}</View>)}</View>)}
      <Text style={styles.muted}>Use the arrows for the rest of the month. Tap a habit to open its calendar or edit it.</Text>
    </Card>}
    </>}
    <EditorModal visible={!!selected} title={selected?.name||'Habit calendar'} onClose={()=>setCalendar(null)}>{selected&&<><Text style={styles.label}>{new Date(month+'-01T12:00:00').toLocaleDateString([],{month:'long',year:'numeric'})} · {count(selected)} check-ins</Text><View style={{flexDirection:'row'}}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day=><Text key={day} style={[styles.muted,{width:'14.285%',textAlign:'center',fontSize:9}]}>{day}</Text>)}</View><View style={{flexDirection:'row',flexWrap:'wrap'}}>{cells.map((date,i)=><View key={date||i} style={{width:'14.285%',padding:2}}>{date&&cell(selected,date,true)}</View>)}</View><Button secondary label="Edit habit" onPress={()=>{setDraft({id:selected.id,name:selected.name});setCalendar(null);}}/></>}</EditorModal>
    <EditorModal visible={!!draft} title={draft?.id?'Edit habit':'Add habit'} onClose={()=>setDraft(null)}>{draft&&<><Field label="Habit name" value={draft.name} onChangeText={name=>setDraft({...draft,name})} maxLength={80}/><Text accessibilityRole="alert" style={styles.error}>{draft.error||''}</Text><Button label="Save habit" disabled={!draft.name.trim()} onPress={save}/>{draft.id&&<Button secondary label="Remove habit" onPress={async()=>{ if(!(await confirmAction('Remove habit?','This removes the habit from this month. Earlier months stay available.','Remove habit')))return; try { await update((s,at)=>{game.removeHabitTodayXP(s,month,draft.id,at);s.habitMonths[month]=s.habitMonths[month].filter(h=>h.id!==draft.id);});setDraft(null); } catch(error) { setDraft({...draft,error:error.message}); } }}/>}</>}</EditorModal>
  </>;
}
