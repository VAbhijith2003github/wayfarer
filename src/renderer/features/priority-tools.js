'use strict';
const repeatCadences = { daily: 'Every day', weekdays: 'Weekdays', weekly: 'Weekly on the planned day', custom: 'Custom days' };
const repeatDayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const validRepeatInterval = weeks => Number.isInteger(weeks) && weeks >= 1 && weeks <= 8;

function recurrenceFields(rule = {}, allowOnce = false) {
  const cadence = rule.cadence ?? 'once';
  const choices = allowOnce ? { once: 'Does not repeat', ...repeatCadences } : repeatCadences;
  return `<div class="repeat-fields">
    <label>Repeat<select name="recurrence">${Object.entries(choices).map(([key, label]) =>
      `<option value="${key}" ${cadence === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <div class="repeat-custom" ${cadence === 'custom' ? '' : 'hidden'}>
      <fieldset class="repeat-days"><legend>Repeat on</legend>${repeatDayNames.map((day, index) =>
        `<label><input type="checkbox" name="repeatDays" value="${index}" ${rule.weekdays?.includes(index) ? 'checked' : ''}>${day}</label>`).join('')}</fieldset>
      <label>Repeat every (weeks)<input type="number" name="repeatInterval" ${cadence === 'custom' ? '' : 'disabled'} min="1" max="8" value="${validRepeatInterval(rule.interval) ? rule.interval : 1}"></label>
    </div>
    <label class="repeat-end" ${cadence === 'once' ? 'hidden' : ''}><span>End date <small>Optional</small></span><input name="repeatEnd" ${cadence === 'once' ? 'disabled' : ''} type="date" min="1900-01-01" max="9999-12-31" value="${escapeHtml(rule.endDate)}"></label>
  </div>`;
}

function recurringManager(){
  const rules = state.recurringQuests ?? [];
  const today = dayInfo(state, Date.now()).key;
  const upcoming = new Map();
  for (const task of state.quests) {
    if (!task.recurrenceId || task.completed || task.deletedAt || task.archivedAt || task.recurrenceHidden || task.plannedDate < today) continue;
    if (!upcoming.has(task.recurrenceId) || task.plannedDate < upcoming.get(task.recurrenceId)) {
      upcoming.set(task.recurrenceId, task.plannedDate);
    }
  }
  openDialog('Recurring tasks', `<div class="row between recurring-toolbar">
    <p class="muted small">Manage schedules and upcoming occurrences.</p>
    <button type="button" class="primary" data-repeat-create>New recurring task</button></div>
    <div class="recurring-list">${rules.map(rule => {
      const days = repeatDayNames.filter((_, index) => rule.weekdays?.includes(index)).join(', ');
      const cadence = rule.cadence === 'custom' ? days + (rule.interval > 1 ? ' · Every ' + rule.interval + ' weeks' : ' · Every week') :
        rule.cadence === 'weekly' ? 'Weekly · ' + repeatDayNames[new Date(rule.startDate + 'T12:00:00').getDay()] :
        repeatCadences[rule.cadence] ?? rule.cadence;
      const project = byId(state.projects, rule.project);
      const next = rule.active ? upcoming.get(rule.id) : '';
      return `<article class="recurring-rule">
        <div class="row between"><h3>${escapeHtml(rule.title)}</h3><span class="recurring-status ${rule.active ? 'gold' : 'muted'}">${rule.active ? 'Active' : 'Paused'}</span></div>
        ${rule.description ? `<p class="recurring-description">${escapeHtml(rule.description)}</p>` : ''}
        <dl><div><dt>Repeats</dt><dd>${escapeHtml(cadence)}</dd></div>
          <div><dt>Next task</dt><dd>${next ? escapeHtml(dayLabel(next)) : '—'}</dd></div>
          <div><dt>Focus target</dt><dd>${escapeHtml(rule.target)} min</dd></div>
          <div><dt>Project</dt><dd>${escapeHtml(project?.name ?? 'Unassigned')}</dd></div>
          <div><dt>Starts</dt><dd>${escapeHtml(dayLabel(rule.startDate))}</dd></div>
          <div><dt>Ends</dt><dd>${rule.endDate ? escapeHtml(dayLabel(rule.endDate)) : 'No end date'}</dd></div></dl>
        <div class="actions"><button type="button" data-repeat-edit="${escapeHtml(rule.id)}">Edit schedule</button><button type="button" data-repeat-toggle="${escapeHtml(rule.id)}">${rule.active ? 'Pause' : 'Resume'}</button></div>
      </article>`;
    }).join('') || '<div class="quest-view-empty"><h3>No recurring tasks yet</h3><p class="muted">Create a recurring task and choose when it repeats.</p></div>'}</div>`, '', null, 'recurring');
}

function editRecurringSchedule(rule) {
  $('#dialog').close();
  openDialog('Edit recurring schedule', `<div class="stack">
    <h3>${escapeHtml(rule.title)}</h3>
    <p class="muted small">Changes apply to upcoming tasks that haven’t been started, committed, or rescheduled.</p>
    <label>Start date<input type="date" name="repeatStart" min="1900-01-01" max="9999-12-31" value="${escapeHtml(rule.startDate)}" required></label>
    ${recurrenceFields(rule)}</div>`,
  'Save schedule', (data, now) => {
    const cadence = data.get('recurrence');
    const startDate = data.get('repeatStart');
    const endDate = data.get('repeatEnd');
    const weekdays = data.getAll('repeatDays').map(Number);
    const interval = Number(data.get('repeatInterval') || 1);
    if (!Object.hasOwn(repeatCadences, cadence) || !validQuestDate(startDate) ||
        (endDate && (!validQuestDate(endDate) || endDate < startDate)) ||
        (cadence === 'custom' && (!weekdays.length || !validRepeatInterval(interval)))) {
      notify('Choose valid dates, repeat days, and an interval from 1 to 8 weeks.');
      return false;
    }
    recurrence.editSchedule(state, rule, { cadence, startDate, endDate, weekdays, interval }, now);
    notify('Recurring schedule saved.');
    return true;
  });
}

function backupControls() {
  return `<div class="settings-group backup-panel">
    <h3>Backups &amp; restore</h3>
    <div class="actions">
      <button type="button" data-priority="snapshot">Save recovery point</button>
      <button type="button" data-priority="export">Export backup file</button>
      <button type="button" data-priority="choose-restore">Restore from file</button>
      <button type="button" data-priority="backups">Browse local backups</button>
    </div>
    <details class="muted small"><summary>How backups work</summary>
      <p>Wayfarer keeps up to 30 daily backups, 10 manual backups, and 10 copies made before a restore. Restores show a preview and back up your current workspace first. Restored timers stay stopped.</p>
    </details>
  </div>`;
}

async function browseBackups(){
 const result=await window.wayfarerProgress.backups();if(result.error)return notify(result.error);
 openDialog('Local backups',`<p class="muted small">Choose a recovery point to preview. Your workspace changes only after you confirm Restore backup.</p><div class="backup-list">${result.backups.map(item=>`<div class="backup-entry"><div><strong>${escapeHtml({'daily':'Daily recovery point','manual':'Manual backup','before-restore':'Before restore'}[item.reason])}</strong><div class="small muted">${escapeHtml(appTimeFormatter({ dateStyle: 'medium', hour: undefined, minute: undefined, timeStyle: 'short' }).format(Number(item.id.split('_')[2])))}</div><div class="small muted">${item.quests} quests · ${item.journals} journal pages</div></div><button type="button" data-backup-preview="${escapeHtml(item.id)}">Preview</button></div>`).join('')||'<p class="muted">No backups yet. Create your first backup in Settings.</p>'}</div>`,'',null);
}
function backupCounts(data){return {quests:data.quests.filter(q=>!q.deletedAt&&!q.recurrenceHidden).length,completed:data.quests.filter(q=>!q.deletedAt&&q.completed).length,journals:new Set([...Object.keys(data.journal),...Object.keys(data.journalBlocks??{}),...Object.keys(data.journalTitles??{})]).size,xp:xpTotal(data),sessions:data.sessions.length,habits:Object.values(data.habitMonths??{}).reduce((n,rows)=>n+rows.length,0)}}
function showRestorePreview(result){
 if(result.error)return notify(result.error);if(result.canceled)return;
 const current=backupCounts(state);const labels={xp:'XP',quests:'Tasks',completed:'Completed',journals:'Journal pages',sessions:'Focus / break sessions',habits:'Monthly habit rows'};
 if($('#dialog').open)$('#dialog').close();
 openDialog('Restore this backup?',`<p class="backup-source">${escapeHtml(result.name)}</p><p class="muted small">${result.summary.savedAt?'Saved '+escapeHtml(appTimeFormatter({ dateStyle: 'medium', hour: undefined, minute: undefined, timeStyle: 'short' }).format(new Date(result.summary.savedAt))):'Backup date unavailable'}</p>
 <table class="restore-comparison"><thead><tr><th>Progress</th><th>Current</th><th>Backup</th></tr></thead><tbody>${Object.entries(labels).map(([key,label])=>`<tr><th>${label}</th><td>${current[key]}</td><td>${result.summary[key]}</td></tr>`).join('')}</tbody></table>
 <p class="muted small">This replaces your current workspace. A safety backup is created first, and running timers are stopped.</p>`, 'Restore backup',()=>{
   const button=$('#form .primary');if(button.disabled||!save())return false;
   dataGeneration++;restoringBackup=true;focusAudio.stop();
   button.disabled=true;button.textContent='Restoring…';
   window.wayfarerProgress.restore(result.token).then(restored=>{
    if(restored.error){restoringBackup=false;syncFocusAudio();button.disabled=false;button.textContent='Restore backup';notify(restored.error);if(restored.requiresReload){focusAudio.stop();document.querySelectorAll('button,input,select,textarea').forEach(e=>e.disabled=true)}return}
    restoringBackup=false;dataGeneration++;focusAudio.stop();finishCardDrag();finishCalendarDrag();scheduleUndo=null;
    state=restored.state;enableProductivity(state);state.conversation??=[];chosen=null;manualPopup=false;
    habitMonth=null;questCalendar=null;questWeek=null;questFilters={search:'',status:'',project:''};
    journalDay=dateKey(Date.now());journalMonth=null;closeJournalMenu();removedJournalBlock=null;lastJournalBlock=null;
    reportFilters={preset:'week',from:'',through:'',project:''};page='camp';
    $('#dialog').close();
    syncPopup();render();notify(restored.warning||'Backup restored. Your previous workspace is saved in local backups.');
   }).catch(()=>{restoringBackup=false;syncFocusAudio();button.disabled=false;button.textContent='Restore backup';notify('Restore could not finish. Try again.');});
   return false;
 });
}
function undoSchedule(){
 if(!scheduleUndo)return;
 const {id,from,to}=scheduleUndo;const quest=state.quests.find(q=>q.id===id);scheduleUndo=null;
 if(!quest||quest.deletedAt||quest.plannedDate!==to){render();return notify('This quest changed after the move. Open its details to choose a date.');}
 if(from===undefined)delete quest.plannedDate;else quest.plannedDate=from;
 save();render();notify('Date move undone.');
}
function moveCalendarQuest(id,date){
 const quest=state.quests.find(q=>q.id===id&&!q.deletedAt&&!q.recurrenceHidden);
 if(!quest||!validQuestDate(date)||questDisplayDate(state,quest)===date)return;
 scheduleUndo={id,from:quest.plannedDate,to:date};quest.plannedDate=date;save();render();
 clearTimeout(noticeTimer);window.wayfarerReact.render($('#notice'), '<span>Quest moved to '+escapeHtml(dayLabel(date))+'.</span> <button type="button" data-priority="undo-schedule">Undo</button>');
 noticeTimer=setTimeout(()=>{window.wayfarerReact.text($('#notice'),'')},10000);
}
let calendarDrag=null;let calendarScroll=null;let suppressCalendarClick=0;
function calendarTarget(x,y){return document.elementFromPoint(x,y)?.closest('[data-calendar-day]')}
function finishCalendarDrag(){
 if(!calendarDrag)return;
 const drag=calendarDrag;calendarDrag=null;cancelAnimationFrame(calendarScroll);drag.preview?.remove();drag.source.classList.remove('calendar-dragging');
 if(boardView.hasPointerCapture(drag.pointer))boardView.releasePointerCapture(drag.pointer);
 document.querySelectorAll('.calendar-drop-target').forEach(e=>e.classList.remove('calendar-drop-target'));
}
function calendarAutoScroll(){
 if(!calendarDrag?.active)return;
 const {x,y}=calendarDrag;const edge=60;
 if(y>innerHeight-edge)window.scrollBy(0,12);else if(y<edge)window.scrollBy(0,-12);
 const scroll=document.querySelector('.quest-calendar-scroll');if(scroll){const box=scroll.getBoundingClientRect();if(x>box.right-35)scroll.scrollLeft+=10;else if(x<box.left+35)scroll.scrollLeft-=10}
 document.querySelectorAll('.calendar-drop-target').forEach(e=>e.classList.remove('calendar-drop-target'));
 calendarTarget(x,y)?.classList.add('calendar-drop-target');calendarScroll=requestAnimationFrame(calendarAutoScroll);
}
boardView.addEventListener('pointerdown',event=>{
 const source=event.target.closest('[data-calendar-quest]');if(!source||calendarDrag||event.button!==0||!event.isPrimary)return;
 calendarDrag={id:source.dataset.calendarQuest,source,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,active:false};
 boardView.setPointerCapture(event.pointerId);
});
boardView.addEventListener('pointermove',event=>{
 const drag=calendarDrag;if(!drag||drag.pointer!==event.pointerId)return;drag.x=event.clientX;drag.y=event.clientY;
 if(!drag.active&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<7)return;
 if(!drag.active){drag.active=true;drag.source.classList.add('calendar-dragging');drag.preview=document.createElement('div');drag.preview.className='kanban-drag-preview';drag.preview.textContent=state.quests.find(q=>q.id===drag.id).title;document.body.append(drag.preview);calendarScroll=requestAnimationFrame(calendarAutoScroll)}
 drag.preview.style.left=Math.max(8,Math.min(drag.x+12,innerWidth-230))+'px';drag.preview.style.top=Math.max(8,Math.min(drag.y+12,innerHeight-55))+'px';drag.preview.style.width='215px';event.preventDefault();
});
boardView.addEventListener('pointerup',event=>{
 const drag=calendarDrag;if(!drag||drag.pointer!==event.pointerId)return;const target=drag.active?calendarTarget(event.clientX,event.clientY)?.dataset.calendarDay:null;
 const active=drag.active;const source=drag.source;finishCalendarDrag();
 if(active){suppressCalendarClick=performance.now()+350;if(target)moveCalendarQuest(drag.id,target)}
 else {source.click();suppressCalendarClick=performance.now()+350;}
});
boardView.addEventListener('pointercancel',finishCalendarDrag);boardView.addEventListener('lostpointercapture',finishCalendarDrag);
boardView.addEventListener('click',event=>{if(performance.now()<suppressCalendarClick){event.preventDefault();event.stopImmediatePropagation()}},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(calendarDrag?.active)suppressCalendarClick=performance.now()+350;finishCalendarDrag()}});
document.addEventListener('change', event => {
  if (event.target.name !== 'recurrence') return;
  const fields = event.target.closest('.repeat-fields');
  fields.querySelector('.repeat-custom').hidden = event.target.value !== 'custom';
  fields.querySelector('.repeat-end').hidden = event.target.value === 'once';
  fields.querySelector('[name=repeatInterval]').disabled = event.target.value !== 'custom';
  fields.querySelector('[name=repeatEnd]').disabled = event.target.value === 'once';
});
document.addEventListener('click',async event=>{
 if(restoringBackup)return;
 if (event.target.closest('[data-repeat-create]')) {
  $('#dialog').close();
  newQuest('backlog', '', null, true);
  return;
 }
 const edit=event.target.closest('[data-repeat-edit]');
 if(edit){
  const rule=(state.recurringQuests??[]).find(item=>item.id===edit.dataset.repeatEdit);
  if(rule)editRecurringSchedule(rule);
  return;
 }
 const toggle=event.target.closest('[data-repeat-toggle]');if(toggle){const rule=state.recurringQuests.find(r=>r.id===toggle.dataset.repeatToggle);recurrence.setActive(state,rule,!rule.active);save();$('#dialog').close();render();recurringManager();return}
 const preview=event.target.closest('[data-backup-preview]');if(preview){showRestorePreview(await window.wayfarerProgress.previewBackup(preview.dataset.backupPreview));return}
 const control=event.target.closest('[data-priority]');if(!control)return;
 const action=control.dataset.priority;
 if(action==='recurring')return recurringManager();
 if(action==='undo-schedule')return undoSchedule();
 if(action==='backups')return browseBackups();
 if(!save())return;
 if(action==='snapshot'){const result=await window.wayfarerProgress.snapshot();notify(result.error||'Backup created. Find it in local backups.')}
 if(action==='export'){const result=await window.wayfarerProgress.exportBackup();if(!result.canceled)notify(result.error||'Backup exported.')}
 if(action==='choose-restore')showRestorePreview(await window.wayfarerProgress.chooseRestore());
});


document.querySelector('#dialog').addEventListener('cancel',event=>{if(restoringBackup)event.preventDefault()});





