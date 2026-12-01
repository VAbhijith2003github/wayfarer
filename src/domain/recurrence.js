'use strict';
const recurrence=(()=>{
 const game=typeof module!=='undefined'?require('./game'):{dateKey,dayDue,dayInfo,commit};
 const key=time=>game.dateKey(time);
 const valid=value=>/^\d{4}-\d{2}-\d{2}$/.test(value??'')&&key(new Date(value+'T12:00:00'))===value;
 const shift=(date,days)=>{const time=new Date(date+'T12:00:00');time.setDate(time.getDate()+days);return key(time)};
 function matches(rule,date){
  if(!valid(date)||date<rule.startDate||(rule.endDate&&date>rule.endDate))return false;
  const day=new Date(date+'T12:00:00').getDay();
  const startDay = new Date(rule.startDate + 'T12:00:00').getDay();
  if (rule.cadence === 'daily') return true;
  if (rule.cadence === 'weekdays') return day >= 1 && day <= 5;
  if (rule.cadence === 'weekly') return day === startDay;
  if (rule.cadence !== 'custom' || !rule.weekdays?.includes(day)) return false;
  const interval = Number.isInteger(rule.interval) && rule.interval >= 1 && rule.interval <= 8 ? rule.interval : 1;
  const daysSinceStart = (Date.parse(date) - Date.parse(rule.startDate)) / 86400000;
  return Math.floor((daysSinceStart + startDay) / 7) % interval === 0;
 }
 function occurrence(rule, date) {
  return {id:'repeat-'+rule.id+'-'+date,title:rule.title,description:rule.description,area:rule.area,project:rule.project,target:rule.target,
    plannedDate:date,reminderTime:rule.reminderTime,recurrenceId:rule.id,occurrenceDate:date,focus:0,completed:null,penance:null};
 }
 function reconcileElapsed(data, now=Date.now()) {
  const today=game.dayInfo(data,now).key;
  const previous=data.recurringCommitmentDay;
  if (valid(previous) && previous >= today) return false;
  data.recurringCommitmentDay=today;
  if (!valid(previous)) return true;

  const byId=new Map(data.quests.map(task=>[task.id,task]));
  for (const rule of data.recurringQuests??[]) {
   if (!rule.active || !valid(rule.startDate)) continue;
   const first=rule.startDate>previous?rule.startDate:previous;
   for (let date=first;date<today && (!rule.endDate || date<=rule.endDate);date=shift(date,1)) {
    if (data.days[date]?.settled || !matches(rule,date)) continue;
    const due=data.days[date]?.due ?? game.dayDue(date,data.settings.cutoff);
    if (due>now) continue;
    const id='repeat-'+rule.id+'-'+date;
    let task=byId.get(id);
    if (!task) {
     task=occurrence(rule,date);
     data.quests.push(task);
     byId.set(id,task);
    }
    if (task.plannedDate!==date || task.archivedAt || task.deletedAt || task.recurrenceHidden ||
        task.recurringCommitmentSkippedOn===date) continue;
    const day=data.days[date]??={due,quests:[],settled:false};
    if (!day.quests.includes(task.id)) day.quests.push(task.id);
   }
  }
  return true;
 }
 function generate(data,now=Date.now()){
  // Planner dates are calendar dates. The commitment cutoff controls XP,
  // not whether today's scheduled occurrence exists on the timeline.
  const today=game.dateKey(now);const existing=new Set(data.quests.map(q=>q.id));let changed=false;
  for(const rule of data.recurringQuests??[]){
   if(!rule.active||!valid(rule.startDate))continue;
   const start=rule.startDate>today?rule.startDate:today;
   for(let i=0;i<60;i++){
    const date=shift(start,i);if(!matches(rule,date))continue;
    const id='repeat-'+rule.id+'-'+date;if(existing.has(id))continue;
    data.quests.push(occurrence(rule,date));
    existing.add(id);changed=true;
   }
  }return changed;
 }
 function isScheduledCommitment(data, task, date) {
  return Boolean(task.recurrenceId && task.plannedDate === date &&
    !task.archivedAt && !task.deletedAt && !task.recurrenceHidden &&
    data.recurringQuests?.some(rule => rule.id === task.recurrenceId && rule.active));
 }
 function commitScheduled(data, now=Date.now()) {
  const {key: today}=game.dayInfo(data,now);
  const committed=new Set(data.days[today]?.quests ?? []);
  let changed=false;
  for(const task of data.quests){
   if(task.completed||committed.has(task.id)||task.recurringCommitmentSkippedOn===today||!isScheduledCommitment(data,task,today))continue;
   game.commit(data,task,now);
   changed=true;
  }
  return changed;
 }
 function refreshSchedule(data,rule,now){
  const today=game.dateKey(now);
  const committed=new Set(Object.values(data.days).flatMap(day=>day.quests));
  for(const task of data.quests){
   if(task.recurrenceId!==rule.id||task.completed||task.focus||data.timer?.quest===task.id||
      task.deletedAt||task.archivedAt||committed.has(task.id)||task.plannedDate!==task.occurrenceDate||
      task.plannedDate<today)continue;
   if(!rule.active&&task.plannedDate===today)continue;
   task.recurrenceHidden=!rule.active||!matches(rule,task.occurrenceDate);
  }
  if(rule.active)generate(data,now);
 }
 function setActive(data,rule,active,now=Date.now()){
  rule.active=active;
  refreshSchedule(data,rule,now);
 }
 function editSchedule(data,rule,values,now=Date.now()){
  Object.assign(rule,values);
  refreshSchedule(data,rule,now);
 }
 return {matches,generate,reconcileElapsed,commitScheduled,isScheduledCommitment,setActive,editSchedule};
})();
if(typeof module!=='undefined')module.exports=recurrence;

