const { game, maintain, writeWorkspace, readWorkspace } = require('./workspace');
const { shiftQuestDay } = require('./domain/task-dates');
const { saveAlarm, journalSnapshot } = require('./features');
function createDemoProfile(now = Date.now()) {
  const state = readWorkspace(null), today = game.dateKey(now), first = shiftQuestDay(today, -179);
  const at = (date, hour, minute = 0) => +new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`);
  state.demoProfile = { id: 'six-month-demo-v1', name: 'Alex · Demo profile', from: first, through: today, synthetic: true };
  Object.assign(state.settings, { focus: 45, rest: 10, cutoff: '00:00', theme: 'porcelain', font: 'montserrat', timeFormat: '12', focusSound: 'off', timerChime: false, dailyReminder: false, nativeNotifications: false, notificationBell: 'soft', taskReminderLead: 10 });
  state.projects = [
    { id: 'demo-work', name: 'Product launch', pinned: true }, { id: 'demo-learning', name: 'Learning & research', pinned: true },
    { id: 'demo-health', name: 'Health & movement' }, { id: 'demo-home', name: 'Home & life' }, { id: 'demo-writing', name: 'Writing studio' },
    { id: 'demo-archive', name: 'Spring portfolio', archivedAt: at(shiftQuestDay(today, -45), 18) },
  ].map(p => ({ created: at(first, 8), ...p }));
  const titles = [
    ['Review onboarding feedback', 'Refine dashboard layouts', 'Write release notes', 'Plan the next sprint', 'Test the mobile checkout'],
    ['Study a chapter on system design', 'Practise conversational Spanish', 'Summarise a research paper', 'Complete the statistics exercises', 'Review spaced-repetition notes'],
    ['Strength training', 'Long walk by the park', 'Mobility and stretching', 'Plan this week’s meals', 'Easy recovery run'],
    ['Review the monthly budget', 'Organise the bookshelf', 'Book the dentist appointment', 'Plan a weekend trip', 'Sort receipts and paperwork'],
    ['Draft the weekly essay', 'Edit the opening paragraph', 'Outline the next article', 'Collect story ideas', 'Publish the monthly newsletter'],
  ];
  const habitNames = ['Read 20 pages', 'Move for 30 minutes', 'Drink enough water', 'Journal', 'Practise Spanish', 'No screens before bed'];
  const addTask = (id, title, date, project, options = {}) => {
    const q = { id, title, description: 'Demo entry. Review the notes, choose the next concrete step, and record the result.', project, area: null, created: at(date, 8), plannedDate: date, reminderTime: '', target: 45, focus: 0, completed: null, inProgress: false, ...options };
    state.quests.push(q); return q;
  };
  for (let i = 0; i < 180; i++) {
    const date = shiftQuestDay(first, i), weekday = new Date(date + 'T12:00:00').getDay(), weekend = weekday === 0 || weekday === 6;
    const month = date.slice(0, 7);
    state.habitMonths[month] ??= habitNames.map((name, h) => ({ id: `demo-habit-${month}-${h}`, identityId: `demo-habit-${h}`, name, checked: {}, xpStart: month === first.slice(0, 7) ? first : month + '-01' }));
    for (let h = 0; h < habitNames.length; h++) if ((i * 7 + h * 3) % (h === 5 ? 7 : 11) > 1 && (date < today || h < 3)) state.habitMonths[month][h].checked[date] = true;
    const ids = [], count = weekend ? 1 : 2 + Number(i % 5 === 0);
    for (let n = 0; n < count; n++) {
      const p = (i + n * 2) % 5, hour = 9 + n * 3, minutes = [25, 35, 45, 50, 60][(i + n) % 5];
      const q = addTask(`demo-task-${i}-${n}`, titles[p][Math.floor(i / 5 + n) % 5], date, state.projects[p].id, { target: minutes, reminderTime: `${String(hour).padStart(2, '0')}:30` });
      ids.push(q.id);
      const completed = date < today ? (i + n) % 9 !== 0 : n === 0 && at(date, hour + 1) < now;
      if (completed || date < today && i % 4 === 0) {
        const start = at(date, hour, 35), length = (minutes - ((i + n) % 3) * 5) * 60000;
        if (start + length <= now) {
          state.sessions.push({ quest: q.id, project: q.project, mode: 'focus', start, duration: length }); q.focus = length;
          if (i % 3 === 0 && start + length + 300000 <= now) state.sessions.push({ quest: null, mode: 'rest', start: start + length, duration: 300000 });
        }
      }
      if (completed) { q.completed = Math.min(now - 60000, at(date, hour + 1, 30)); state.ledger.push({ at: q.completed, amount: q.focus > 0 && q.focus < q.target * 60000 ? 25 : 20, label: q.title, questId: q.id }); }
      if (date < today) q.reminderSentFor = at(date, hour, 30);
      if (date < shiftQuestDay(today, -60) && i % 13 === 0) q.archivedAt = at(shiftQuestDay(date, 2), 17);
    }
    state.days[date] = { due: game.dayDue(date, '00:00'), quests: ids, settled: false };
    if (i % 3 !== 1) {
      const text = i % 7 === 0 ? 'A slower day helped me notice what actually matters. I protected time for learning and left space for a walk.' : 'The morning focus block went well. I kept the next step small, finished one useful thing, and moved the remaining work into tomorrow’s plan.';
      state.journalTitles ??= {}; state.journalBlocks ??= {};
      state.journalTitles[date] = ['A little more clarity', 'Making steady progress', 'Space to think', 'Small wins add up', 'A good day to reset'][i % 5];
      state.journal[date] = text;
      state.journalBlocks[date] = [
        { id: `demo-journal-${i}-heading`, type: 'heading', text: 'What went well' },
        { id: `demo-journal-${i}-text`, type: 'text', text, html: `<p>${text}</p>` },
        { id: `demo-journal-${i}-check`, type: 'check', text: 'Make tomorrow’s first task clear before signing off.', checked: i % 4 !== 0 },
        { id: `demo-journal-${i}-quote`, type: 'quote', text: 'Consistency is built in ordinary moments.' },
      ];
    }
  }
  // Leave a useful mix visible today and on the Kanban board.
  const active = [
    ['Polish the launch presentation', 'demo-work', '10:00', 'progress'], ['Finish the accessibility review', 'demo-work', '14:00', 'today'],
    ['Read and annotate the next research paper', 'demo-learning', '16:00', 'today'], ['Evening walk and mobility', 'demo-health', '18:30', 'today'],
    ['Draft a short reflection for the newsletter', 'demo-writing', '', 'backlog'], ['Plan the weekend groceries', 'demo-home', '', 'backlog'],
    ['Compare three ideas for the next side project', null, '', 'backlog'],
  ];
  for (let i = 0; i < active.length; i++) {
    const [title, project, time, status] = active[i], q = addTask('demo-active-' + i, title, status === 'backlog' ? '' : today, project, { reminderTime: time, inProgress: status === 'progress', created: now - 3 * 86400000 });
    if (status !== 'backlog') state.days[today].quests.push(q.id);
    if (i === 0) {
      const start = Math.min(at(today, 9), now - 35 * 60000); q.focus = 30 * 60000;
      state.sessions.push({ quest: q.id, project, mode: 'focus', start, duration: q.focus });
    }
  }
  for (let d = 1; d <= 12; d++) addTask('demo-upcoming-' + d, ['Prepare the weekly review', 'Review the next milestone', 'Plan a focused study session'][d % 3], shiftQuestDay(today, d), state.projects[d % 5].id, { reminderTime: d % 2 ? '09:30' : '15:00' });
  state.recurringQuests = [
    { id: 'demo-repeat-review', title: 'Weekly review and next-week planning', description: 'Review progress, tidy the inbox and choose the next priorities.', cadence: 'weekly', startDate: shiftQuestDay(today, -175), active: true, project: 'demo-work', area: null, reminderTime: '17:00', target: 30, focus: 0, created: at(first, 8), completed: null },
    { id: 'demo-repeat-reading', title: 'Daily reading session', description: 'Read, highlight and save one useful idea.', cadence: 'daily', startDate: today, active: true, project: 'demo-learning', area: null, reminderTime: '20:00', target: 25, focus: 0, created: now, completed: null },
  ];
  state.recurringReconciledThrough = today;
  state.focusPledges = [{ from: first, minutes: 90, weekdaysOnly: false }, { from: shiftQuestDay(today, -90), minutes: 120, weekdaysOnly: true }, { from: shiftQuestDay(today, -30), minutes: 150, weekdaysOnly: true }];
  state.plannerBlocks = [
    { id: 'demo-block-lunch', date: today, start: 12 * 60 + 30, end: 13 * 60 + 15, title: 'Lunch & a short walk', taskId: null },
    { id: 'demo-block-review', date: today, start: 17 * 60, end: 17 * 60 + 30, title: 'Review the day and plan tomorrow', taskId: null },
  ];
  state.notifications = Array.from({ length: 94 }, (_, i) => ({ id: 'demo-notification-' + i, title: ['Focus complete', 'Task reminder', 'Today’s plan', 'Break complete'][i % 4], body: ['You finished a focused session. Take a break when you’re ready.', 'Review the next project milestone.', 'Your daily plan is ready to review.', 'Ready for your next focus session?'][i % 4], at: now - (i * 13 + 10) * 60000, read: i > 3 }));
  saveAlarm(state, { time: '07:00', label: 'A calm start', repeat: true, weekdays: [1, 2, 3, 4, 5], sound: 'morning', snooze: 10 }, now);
  saveAlarm(state, { time: '20:30', label: 'Wind down and read', repeat: true, weekdays: [0, 1, 2, 3, 4, 5, 6], sound: 'cascade', snooze: 5 }, now);
  state.clock.alarms.forEach(a => { a.enabled = false; });
  state.clock.stopwatch = { elapsed: 154320, startedAt: null, laps: [154320, 100420, 51200] };
  state.settings.reflectionTemplate = { title: 'Weekly reflection', blocks: [{ id: 'demo-template-1', type: 'heading', text: 'What moved forward?' }, { id: 'demo-template-2', type: 'text', text: '' }] };
  maintain(state, now);
  state.journalBlocks[today] = [...(state.journalBlocks[today] || []), journalSnapshot(state, today)];
  state.ledger.sort((a, b) => a.at - b.at);
  delete state.cloudWorkspaceSync; delete state.ringingAlarm;
  return readWorkspace(writeWorkspace(state, now));
}
module.exports = { createDemoProfile };
