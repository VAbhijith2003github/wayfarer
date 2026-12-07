'use strict';

const MINUTE = 60_000;
const BASE_XP = 20;
const SPEED_XP = 5;
const MISS_XP = 10;
const CLEAR_XP = 10;
const ranks = ['Initiate', 'Scout', 'Vanguard', 'Guardian', 'Legend'];

// Older saves may contain the retired Areas feature. XP lives in the ledger.
function migrateAreas(state) {
  const retirementId = () => `retire-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  delete state.areas;
  for (const task of state.quests ?? []) delete task.area;
  for (const rule of state.recurringQuests ?? []) delete rule.area;
  const sync = state.cloudWorkspaceSync;
  if (sync) {
    for (const [id, fingerprint] of Object.entries(sync.acknowledged ?? {})) {
      const record = JSON.parse(fingerprint);
      if (record.kind === 'area') {
        const retired = { id: record.id, kind: 'area', key: record.key, data: null };
        sync.acknowledged[id] = JSON.stringify(retired);
        if (!(sync.pending ??= {})[id]) sync.pending[id] = { ...retired, operationId: retirementId() };
      } else if (['task', 'recurrence'].includes(record.kind) && record.data?.value && 'area' in record.data.value) {
        delete record.data.value.area;
        sync.acknowledged[id] = JSON.stringify(record);
      }
    }
    for (const [id, record] of Object.entries(sync.pending ?? {})) {
      if (record.kind === 'area' && record.data !== null) {
        sync.pending[id] = { ...record, data: null, operationId: retirementId() };
      } else if (record.kind === 'area' && !/^[A-Za-z0-9_-]{1,180}$/.test(record.operationId)) {
        record.operationId = retirementId();
      } else if (['task', 'recurrence'].includes(record.kind) && record.data?.value) delete record.data.value.area;
    }
  }
  return state;
}

function enableProductivity(state) {
  migrateAreas(state);
  state.settings.productivityMode = true;
  migrateHabitIdentities(state);
  if (state.focusProjectBackfillVersion !== 1) {
    const projects = new Map(state.quests.filter(task => task.project).map(task => [task.id, task.project]));
    for (const session of state.sessions) {
      if (session.mode === 'focus' && session.project === null && projects.has(session.quest)) {
        session.project = projects.get(session.quest);
      }
    }
    if (state.timer?.mode === 'focus' && state.timer.project === null && projects.has(state.timer.quest)) {
      state.timer.project = projects.get(state.timer.quest);
    }
    state.focusProjectBackfillVersion = 1;
  }
  if (!state.cutoffHistoryVersion) {
    const tasks = new Map(state.quests.map(task => [task.id, task]));
    for (const day of Object.values(state.days)) {
      if (!day.settled || Array.isArray(day.outcomes)) continue;
      day.outcomes = [...new Set(day.quests)].filter(id => tasks.has(id)).map(id => {
        const task = tasks.get(id);
        return { id, project: task.project ?? null, finished: Boolean(task.completed && task.completed < day.due) };
      });
    }
    state.cutoffHistoryVersion = 1;
  }
  return state;
}

// Preserve monthly row IDs, which older XP entries already reference.
function migrateHabitIdentities(state) {
  if (state.habitIdentityVersion === 1) return;
  let previousMonth;
  let previous = [];
  for (const [month, rows] of Object.entries(state.habitMonths ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    const [year, number] = month.split('-').map(Number);
    const adjacent = dateKey(new Date(year, number - 2, 1, 12)).slice(0, 7) === previousMonth;
    for (const row of rows) {
      if (row.identityId) continue;
      const name = row.name.trim().toLowerCase();
      const matches = adjacent ? previous.filter(item => item.name.trim().toLowerCase() === name) : [];
      const unique = rows.filter(item => item.name.trim().toLowerCase() === name).length === 1;
      row.identityId = unique && matches.length === 1 ? matches[0].identityId : month + ':' + row.id;
    }
    previousMonth = month;
    previous = rows;
  }
  state.habitIdentityVersion = 1;
}

function assignTaskProject(state, task, project) {
  if (task.project === project) return;
  if (project) {
    for (const session of state.sessions) {
      if (session.mode === 'focus' && session.quest === task.id && session.project === null) session.project = project;
    }
    if (state.timer?.mode === 'focus' && state.timer.quest === task.id && state.timer.project === null) {
      state.timer.project = project;
    }
  }
  task.project = project;
}

function initialState() {
  return {
    projects: [], quests: [], days: {}, journal: {}, sessions: [], ledger: [], habitMonths: {},
    settings: { focus: 25, rest: 5, cutoff: '00:00', theme: 'porcelain', font: 'montserrat' }, timer: null
  };
}

function dateKey(time) {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

function dayDue(day, cutoff) {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, minutes] = cutoff.split(':').map(Number);
  return +new Date(year, month - 1, date + Number(hours === 0 && minutes === 0), hours, minutes);
}

function dayInfo(state, now) {
  let key = dateKey(now);
  let due = state.days[key]?.due ?? dayDue(key, state.settings.cutoff);
  while (now >= due || state.days[key]?.settled) {
    const next = new Date(key + 'T12:00:00');
    next.setDate(next.getDate() + 1);
    key = dateKey(next);
    due = state.days[key]?.due ?? dayDue(key, state.settings.cutoff);
  }
  return { key, due };
}

function commit(state, quest, now) {
  const { key, due } = dayInfo(state, now);
  const day = state.days[key] ??= { due, quests: [], settled: false };
  if (!quest.completed && !day.quests.includes(quest.id)) day.quests.push(quest.id);
}

function xpTotal(state) {
  return Math.max(0, state.ledger.reduce((total, entry) => Math.max(0, total + entry.amount), 0));
}

const productivityTiers = [
  {name:'Novice',xp:0},{name:'Amateur',xp:100},{name:'Intermediate',xp:300},
  {name:'Advanced',xp:600},{name:'Expert',xp:1000},{name:'Master',xp:1800},{name:'Grandmaster',xp:3000}
];
function tierOf(xp) {
  const total = Math.max(0, Number(xp) || 0);
  const index = productivityTiers.findLastIndex(tier => total >= tier.xp);
  const current = productivityTiers[index], next = productivityTiers[index+1] ?? null;
  return { ...current, index, next, remaining: next ? next.xp-total : 0,
    progress: next ? (total-current.xp)/(next.xp-current.xp)*100 : 100 };
}
function rankOf(xp) {
  const tier = Math.floor(xp / 100);
  return ranks[tier] ?? 'Legend ' + (tier - 3);
}

function settle(state, now) {
  let changed = false;
  for (const [key, day] of Object.entries(state.days).sort((a, b) => a[1].due - b[1].due)) {
    if (day.settled || day.due > now) continue;
    const missed = day.quests.filter(id => {
      const quest = state.quests.find(item => item.id === id);
      return !quest.completed || quest.completed >= day.due;
    });
    day.outcomes = [...new Set(day.quests)].map(id => {
      const task = state.quests.find(item => item.id === id);
      return { id, project: task?.project ?? null, finished: Boolean(task?.completed && task.completed < day.due) };
    });
    if (day.quests.length) {
      state.ledger.push({
        at: day.due, amount: missed.length ? -MISS_XP * missed.length : CLEAR_XP,
        label: missed.length ? key + ' · ' + missed.length + ' missed' : key + ' · all quests cleared'
      });
    }
    day.settled = true;
    changed = true;
  }
  return changed;
}

const HABIT_REWARD_XP = 5;
const HABIT_MISS_XP = 5;
function habitXPDate(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value) && dateKey(new Date(value + 'T12:00:00')) === value;
}
function habitXPStart(month, now = Date.now()) {
  const today = dateKey(now);
  return month + '-01' > today ? month + '-01' : today;
}
function settleHabits(state, now = Date.now()) {
  const today = dateKey(now);
  let changed = false;
  const entries = new Map();
  const keyOf = (month, id, day) => JSON.stringify([month, id, day]);
  for (const entry of state.ledger) {
    if (entry.kind === 'habit') entries.set(keyOf(entry.habitMonth, entry.habitId, entry.habitDay), entry);
  }
  const remove = new Set(); const additions = [];
  for (const [month, habits] of Object.entries(state.habitMonths ?? {})) {
    if (!habitXPDate(month + '-01')) continue;
    const monthDate = new Date(month + '-01T12:00:00');
    const end = dateKey(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 12));
    for (const habit of habits) {
      if (!habitXPDate(habit.xpStart)) { habit.xpStart = habitXPStart(month, now); changed = true; }
      const start = habit.xpStart > month + '-01' ? habit.xpStart : month + '-01';
      const through = today < end ? today : end;
      if (start > through) continue;
      const date = new Date(start + 'T12:00:00');
      while (dateKey(date) <= through) {
        const day = dateKey(date);
        const amount = habit.checked?.[day] ? HABIT_REWARD_XP : day < today ? -HABIT_MISS_XP : 0;
        const key = keyOf(month, habit.id, day); const previous = entries.get(key);
        const label = (amount > 0 ? 'Habit · ' : 'Missed habit · ') + habit.name + ' · ' + day;
        if (!amount && previous) { remove.add(previous); changed = true; }
        else if (amount && previous) {
          if (previous.amount !== amount || previous.label !== label) { previous.amount = amount; previous.label = label; changed = true; }
        } else if (amount) {
          const midnight = new Date(day + 'T00:00:00'); midnight.setDate(midnight.getDate() + 1);
          const entry = {kind:'habit', habitMonth:month, habitId:habit.id, habitDay:day,
            at: day === today ? now : +midnight, amount, label};
          additions.push(entry); entries.set(key, entry); changed = true;
        }
        date.setDate(date.getDate() + 1);
      }
    }
  }
  if (remove.size) state.ledger = state.ledger.filter(entry => !remove.has(entry));
  additions.sort((a,b) => a.at - b.at || keyOf(a.habitMonth,a.habitId,a.habitDay).localeCompare(keyOf(b.habitMonth,b.habitId,b.habitDay)));
  for (const entry of additions) {
    const after = state.ledger.findIndex(previous => previous.at > entry.at);
    if (after < 0) state.ledger.push(entry); else state.ledger.splice(after,0,entry);
  }
  return changed;
}
function setHabitCheck(state, month, id, day, checked, now = Date.now()) {
  const habit = state.habitMonths?.[month]?.find(item => item.id === id);
  if (!habit || !habitXPDate(day) || !day.startsWith(month + '-') || day > dateKey(now)) return false;
  settleHabits(state, now);
  habit.checked ??= {};
  if (checked) habit.checked[day] = true; else delete habit.checked[day];
  settleHabits(state, now);
  return true;
}
function removeHabitTodayXP(state, month, id, now = Date.now()) {
  settleHabits(state, now);
  const today = dateKey(now);
  state.ledger = state.ledger.filter(entry => !(entry.kind === 'habit' && entry.habitMonth === month && entry.habitId === id && entry.habitDay === today));
}
function elapsed(timer, now) {
  return Math.max(0, Math.min(timer.remaining, timer.started === null ? 0 : now - timer.started));
}

function activeFocus(state, quest, now) {
  const timer = state.timer;
  return quest.focus + (timer?.mode === 'focus' && timer.quest === quest.id ? elapsed(timer, now) : 0);
}

function checkPenance(quest, focus) {
  if (quest.penance || focus <= quest.target * MINUTE) return false;
  quest.penance = { note: '', cleared: false };
  return true;
}

function isFocusLocked(state, quest) {
  return Boolean(quest && !quest.completed && !quest.deletedAt &&
    state.timer?.mode === 'focus' && state.timer.quest === quest.id);
}

function start(state, quest, mode, now) {
  if (state.timer || quest?.completed || (mode === 'focus' && !quest)) return false;
  if (mode === 'focus') {
    commit(state, quest, now);
    quest.inProgress = true;
  }
  const duration = state.settings[mode] * MINUTE;
  state.timer = {
    quest: quest?.id ?? null, mode, started: now, created: now,
    remaining: duration, duration
  };
  if (mode === 'focus') state.timer.project = quest.project ?? null;
  return true;
}

function pause(state, now) {
  const timer = state.timer;
  if (timer?.shared) return;
  if (!timer || timer.started === null) return;
  const duration = elapsed(timer, now);
  if (duration > 0) {
    const quest = timer.mode === 'focus' ? state.quests.find(item => item.id === timer.quest) : null;
    const session = { quest: timer.quest, mode: timer.mode, start: timer.started, duration };
    if (timer.mode === 'focus') session.project = Object.hasOwn(timer, 'project') ? timer.project : quest?.project ?? null;
    state.sessions.push(session);
    if (quest) {
      quest.focus += duration;
      if (!state.settings.productivityMode) checkPenance(quest, quest.focus);
    }
  }
  timer.remaining -= duration;
  timer.started = null;
}

function tick(state, now) {
  let changed = settle(state, now);
  changed = settleHabits(state, now) || changed;
  const timer = state.timer;
  if (timer?.shared) return changed;
  if (!timer || timer.started === null) return changed;
  if (timer.mode === 'focus' && !state.settings.productivityMode) {
    const quest = state.quests.find(item => item.id === timer.quest);
    changed = checkPenance(quest, activeFocus(state, quest, now)) || changed;
  }
  if (elapsed(timer, now) < timer.remaining) return changed;
  pause(state, now);
  state.timer = null;
  return true;
}

function complete(state, quest, now) {
  tick(state, now);
  if (quest.completed) return;
  if (state.timer?.quest === quest.id) {
    pause(state, now);
    state.timer = null;
  }
  quest.completed = now;
  const award = BASE_XP + (quest.focus > 0 && quest.focus < quest.target * MINUTE ? SPEED_XP : 0);
  state.ledger.push({ at: now, amount: award, label: quest.title, questId: quest.id });
}

function completionAwardIndex(state, quest) {
  return state.ledger.findIndex(item => item.questId === quest.id ||
    (!item.questId && item.at === quest.completed && item.label === quest.title &&
      (item.amount === BASE_XP || item.amount === BASE_XP + SPEED_XP)));
}

function undoCompletion(state, quest) {
  if (!quest.completed || quest.deletedAt) return null;
  const index = completionAwardIndex(state, quest);
  if (index < 0) return null;
  const [{ amount }] = state.ledger.splice(index, 1);
  quest.completed = null;
  quest.inProgress = false;
  return amount;
}

function deleteCompletion(state, quest, now) {
  const amount = undoCompletion(state, quest);
  if (amount === null) return null;
  quest.deletedAt = now;
  for (const day of Object.values(state.days)) day.quests = day.quests.filter(id => id !== quest.id);
  return amount;
}

if (typeof module !== 'undefined') {
  module.exports = { BASE_XP, SPEED_XP, MISS_XP, CLEAR_XP, ranks, migrateAreas, migrateHabitIdentities, assignTaskProject, settle, habitXPDate, elapsed, activeFocus, checkPenance, completionAwardIndex, productivityTiers, tierOf, enableProductivity, initialState, dateKey, dayDue, dayInfo, commit, xpTotal, rankOf, start, pause, tick, complete, isFocusLocked, undoCompletion, deleteCompletion, MINUTE, HABIT_REWARD_XP, HABIT_MISS_XP, habitXPStart, settleHabits, setHabitCheck, removeHabitTodayXP };
}






