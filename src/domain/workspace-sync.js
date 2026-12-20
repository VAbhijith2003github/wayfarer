'use strict';

// Each logical record has its own server-ordered last-write-wins value.
// Rewards travel with their source, so completion/undo cannot leave orphan XP.
const workspaceKinds = ['task', 'project', 'recurrence', 'journal', 'habit', 'day', 'session', 'area', 'planner', 'legacyXP'];
const workspaceClone = value => JSON.parse(JSON.stringify(value));
const workspaceKey = (kind, key) => kind + '-' + Array.from(new TextEncoder().encode(key), b => b.toString(16).padStart(2, '0')).join('');
function workspaceSafe(value, depth = 0) {
  if (depth > 30) return false;
  if (value == null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object') return false;
  return Object.entries(value).every(([key, item]) => !['__proto__', 'prototype', 'constructor'].includes(key) && workspaceSafe(item, depth + 1));
}
function validWorkspaceRecord(record) {
  if (!record || !workspaceKinds.includes(record.kind) || typeof record.key !== 'string' || !record.key || record.key.length > 500 || ['__proto__', 'constructor', 'prototype'].includes(record.key) ||
      record.id !== workspaceKey(record.kind, record.key) || record.id.length > 1400 || !workspaceSafe(record.data) || JSON.stringify(record.data).length > 700000) return false;
  const data = record.data;
  if (data === null) return true;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const value = data.value;
  const rewards = data.rewards;
  if (rewards && (!Array.isArray(rewards) || !rewards.every(e => Number.isFinite(e.at) && Number.isFinite(e.amount) && typeof e.label === 'string'))) return false;
  if (['task', 'project', 'recurrence', 'area', 'planner'].includes(record.kind) && (!value || value.id !== record.key)) return false;
  if (record.kind === 'task' && (typeof value.title !== 'string' || !Number.isFinite(value.target) || value.target <= 0 || !Number.isFinite(data.focusBase) || data.focusBase < 0)) return false;
  if (record.kind === 'task' && (value.completed != null && (!Number.isFinite(value.completed) || value.completed < 0))) return false;
  if (record.kind === 'recurrence' && (typeof value.title !== 'string' || !['daily', 'weekdays', 'weekly', 'custom'].includes(value.cadence))) return false;
  if (['project', 'area', 'habit'].includes(record.kind) && typeof value?.name !== 'string') return false;
  if (record.kind === 'day' && (!Number.isFinite(value?.due) || !Array.isArray(value.quests))) return false;
  if (record.kind === 'day' && !value.quests.every(id => typeof id === 'string')) return false;
  if (record.kind === 'area' && !Number.isFinite(value.xp)) return false;
  if (record.kind === 'habit' && (!/^\d{4}-\d{2}$/.test(data.month) || typeof value.id !== 'string' || record.key !== JSON.stringify([data.month, value.id]) || !value.checked || typeof value.checked !== 'object' || Array.isArray(value.checked))) return false;
  if (record.kind === 'session' && (!Number.isFinite(value?.start) || !Number.isFinite(value.duration) || value.duration < 0 || !['focus', 'rest'].includes(value.mode))) return false;
  if (record.kind === 'journal' && (typeof data.text !== 'string' || typeof data.title !== 'string' || !Array.isArray(data.blocks))) return false;
  if (record.kind === 'journal' && !data.blocks.every(b => b && typeof b.id === 'string' && typeof b.type === 'string' && typeof b.text === 'string')) return false;
  if (record.kind === 'legacyXP' && (!Number.isFinite(value?.at) || !Number.isFinite(value.amount) || typeof value.label !== 'string')) return false;
  return true;
}
function workspaceRecords(state) {
  const records = new Map(), claimed = new Set();
  const add = (kind, key, data) => {
    const record = { id: workspaceKey(kind, key), kind, key, data: workspaceClone(data) };
    if (!validWorkspaceRecord(record)) throw Error('A local ' + kind + ' record needs checking before sync.');
    records.set(record.id, record);
  };
  const rewardsFor = predicate => state.ledger.filter((e, i) => {
    if (claimed.has(i) || !predicate(e)) return false;
    claimed.add(i); return true;
  });
  for (const task of state.quests) {
    const value = workspaceClone(task);
    delete value.focus;
    delete value.area;
    // Delivery state is device-specific; each device retains its own markers.
    delete value.reminderSentFor;
    const recorded = state.sessions.filter(s => s.mode === 'focus' && s.quest === task.id).reduce((n, s) => n + s.duration, 0);
    add('task', task.id, { value, focusBase: Math.max(0, task.focus - recorded),
      rewards: rewardsFor(e => e.questId === task.id || (!e.questId && task.completed && e.at === task.completed && e.label === task.title)) });
  }
  for (const [kind, field] of [['project', 'projects'], ['recurrence', 'recurringQuests'], ['planner', 'plannerBlocks']]) {
    for (const item of state[field] ?? []) {
      const value = workspaceClone(item);
      if (kind === 'recurrence') delete value.area;
      add(kind, value.id, { value });
    }
  }
  for (const key of new Set([...Object.keys(state.journal), ...Object.keys(state.journalBlocks ?? {}), ...Object.keys(state.journalTitles ?? {})])) {
    add('journal', key, { text: state.journal[key] ?? '', title: state.journalTitles?.[key] ?? '', blocks: state.journalBlocks?.[key] ?? [] });
  }
  for (const [month, rows] of Object.entries(state.habitMonths ?? {})) for (const value of rows) {
    add('habit', JSON.stringify([month, value.id]), { month, value,
      rewards: rewardsFor(e => e.kind === 'habit' && e.habitMonth === month && e.habitId === value.id) });
  }
  for (const [key, value] of Object.entries(state.days)) add('day', key, { value,
    rewards: rewardsFor(e => !e.kind && !e.questId && e.at === value.due && e.label.startsWith(key + ' · ')) });
  for (const value of state.sessions) add('session', value.sharedSessionId ? 'shared:' + value.sharedSessionId + ':' + value.segment : JSON.stringify([value.quest, value.mode, value.start]), { value });
  state.ledger.forEach((value, i) => { if (!claimed.has(i)) add('legacyXP', JSON.stringify([value.at, value.label, value.amount]), { value }); });
  return records;
}
function captureWorkspaceSync(state, makeId) {
  const sync = state.cloudWorkspaceSync;
  if (!sync?.enabled) return;
  const current = workspaceRecords(state);
  for (const [id, baseline] of Object.entries(sync.acknowledged)) {
    if (!current.has(id)) {
      const previous = JSON.parse(baseline);
      current.set(id, { ...previous, data: null });
    }
  }
  // Include new records removed again before their first acknowledgement.
  for (const [id, pending] of Object.entries(sync.pending)) if (!current.has(id)) current.set(id, { ...pending, data: null });
  for (const [id, record] of current) {
    const clean = { id, kind: record.kind, key: record.key, data: record.data };
    const fingerprint = JSON.stringify(clean);
    const old = sync.acknowledged[id] && JSON.parse(sync.acknowledged[id]);
    if (record.kind === 'session' && (record.data?.value?.sharedSessionId || old?.data?.value?.sharedSessionId)) {
      // The timer owns duration; only an explicit project assignment may be patched separately.
      const project = record.data?.value?.project ?? null;
      if (old?.data?.value?.sharedSessionId && project && project !== (old.data.value.project ?? null)) {
        if (sync.pending[id]?.data?.value?.project !== project) sync.pending[id] = { ...clean, operationId: makeId() };
      } else {
        delete sync.pending[id]; sync.acknowledged[id] = fingerprint;
      }
      continue;
    }
    if (!sync.pending[id] && sync.acknowledged[id] === fingerprint) continue;
    if (sync.pending[id] && JSON.stringify({ ...sync.pending[id], operationId: undefined }) === fingerprint) continue;
    sync.pending[id] = { ...clean, operationId: makeId() };
  }
}
function acceptWorkspaceSync(state, incoming, makeId) {
  const sync = state.cloudWorkspaceSync;
  if (!sync?.enabled) return 0;
  if (!incoming.every(validWorkspaceRecord)) throw Error('Cloud data failed validation. No downloaded changes were applied.');
  const records = workspaceRecords(state);
  let changed = 0;
  const previousProjects = new Map(state.quests.map(task => [task.id, task.project ?? null]));
  const newlyAssigned = new Map();
  for (const raw of incoming) {
    const record = { id: raw.id, kind: raw.kind, key: raw.key, data: raw.data };
    if (record.kind === 'area') {
      // Accept older cloud records only to retire them; Areas no longer exist locally.
      const retired = { ...record, data: null };
      sync.acknowledged[record.id] = JSON.stringify(retired);
      if (!sync.pending[record.id]) sync.pending[record.id] = { ...retired, operationId: `retire-${Date.now()}-${Math.random().toString(36).slice(2)}` };
      continue;
    }
    if (['task', 'recurrence'].includes(record.kind) && record.data?.value) {
      record.data = workspaceClone(record.data);
      delete record.data.value.area;
    }
    const local = records.get(record.id);
    if (record.kind === 'session' && record.data?.value?.sharedSessionId && record.data.value.project == null && local?.data?.value?.project) {
      if (typeof makeId !== 'function') throw Error('A focus project correction needs an operation ID.');
      const corrected = workspaceClone(record);
      corrected.data.value.project = local.data.value.project;
      const pending = sync.pending[record.id];
      sync.pending[record.id] = { ...corrected, operationId: pending?.data?.value?.project === corrected.data.value.project ? pending.operationId : makeId() };
      sync.acknowledged[record.id] = JSON.stringify(record);
      // Persist the queued correction even when the local interval already matches.
      changed++;
      records.set(record.id, corrected);
      continue;
    }
    // Never replace a task while this device is recording its focus interval.
    if (Object.hasOwn(sync.pending, record.id) || (record.kind === 'task' && state.timer?.quest === record.key)) continue;
    if (record.kind === 'task' && record.data?.value?.project && previousProjects.get(record.key) === null) newlyAssigned.set(record.key, record.data.value.project);
    const fingerprint = JSON.stringify(record);
    if (record.data === null ? records.has(record.id) : JSON.stringify(records.get(record.id)) !== fingerprint) changed++;
    records.set(record.id, workspaceClone(record));
    sync.acknowledged[record.id] = fingerprint;
  }
  for (const [id, record] of records) {
    const value = record.kind === 'session' && record.data?.value;
    const project = value && value.project == null && newlyAssigned.get(value.quest);
    if (!project) continue;
    if (typeof makeId !== 'function') throw Error('A focus project correction needs an operation ID.');
    const corrected = workspaceClone(record);
    corrected.data.value.project = project;
    sync.acknowledged[id] ??= JSON.stringify(record);
    sync.pending[id] = { ...corrected, operationId: makeId() };
    records.set(id, corrected);
    changed++;
  }
  if (state.timer?.mode === 'focus' && state.timer.project == null && newlyAssigned.has(state.timer.quest)) state.timer.project = newlyAssigned.get(state.timer.quest);
  const values = kind => [...records.values()].filter(r => r.kind === kind && r.data !== null);
  state.sessions = values('session').map(r => r.data.value).sort((a, b) => a.start - b.start);
  const oldTasks = new Map(state.quests.map(q => [q.id, q]));
  state.quests = values('task').map(r => {
    const task = r.data.value;
    delete task.area;
    task.focus = r.data.focusBase + state.sessions.filter(s => s.mode === 'focus' && s.quest === task.id).reduce((n, s) => n + s.duration, 0);
    const old = oldTasks.get(task.id);
    if (old?.plannedDate === task.plannedDate && old?.reminderTime === task.reminderTime && old?.reminderSentFor) task.reminderSentFor = old.reminderSentFor;
    return task;
  });
  for (const [kind, field] of [['project', 'projects'], ['recurrence', 'recurringQuests'], ['planner', 'plannerBlocks']]) state[field] = values(kind).map(r => {
    const value = r.data.value;
    if (kind === 'recurrence') delete value.area;
    return value;
  });
  delete state.areas;
  state.days = Object.fromEntries(values('day').map(r => [r.key, r.data.value]));
  // A deleted task must not leave a dangling commitment that can crash settlement.
  const ids = new Set(state.quests.map(q => q.id));
  for (const day of Object.values(state.days)) day.quests = day.quests.filter(id => ids.has(id));
  state.journal = {}; state.journalBlocks = {}; state.journalTitles = {};
  for (const r of values('journal')) { state.journal[r.key] = r.data.text; state.journalBlocks[r.key] = r.data.blocks; state.journalTitles[r.key] = r.data.title; }
  state.habitMonths = {};
  for (const r of values('habit')) (state.habitMonths[r.data.month] ??= []).push(r.data.value);
  state.ledger = [...records.values()].filter(r => r.data).flatMap(r => r.kind === 'legacyXP' ? [r.data.value] : r.data.rewards ?? []);
  state.ledger.sort((a, b) => a.at - b.at || JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return changed;
}
if (typeof module !== 'undefined') module.exports = { workspaceKey, workspaceRecords, validWorkspaceRecord, captureWorkspaceSync, acceptWorkspaceSync };
