'use strict';

const taskSyncFields = ['title', 'description', 'target', 'plannedDate', 'reminderTime', 'scheduleDuration', 'deletedAt', 'archivedAt'];
const taskSyncId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9:_-]{0,179}$/.test(value) && !['constructor', 'prototype'].includes(value);

function taskSyncPayload(task) {
  const result = { title: task.title, description: task.description ?? '', target: task.target };
  for (const field of taskSyncFields.slice(3)) if (task[field] != null && task[field] !== '') result[field] = task[field];
  return result;
}

function validTaskSyncRecord(record) {
  const data = record?.payload;
  if (!taskSyncId(record?.id) || !data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(key => !taskSyncFields.includes(key)) ||
      typeof data.title !== 'string' || !data.title.trim() || data.title.length > 100 ||
      typeof data.description !== 'string' || data.description.length > 20000 ||
      !Number.isInteger(data.target) || data.target < 1 || data.target > 1440) return false;
  if (data.plannedDate != null && (typeof data.plannedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.plannedDate) ||
      !Number.isFinite(+new Date(data.plannedDate + 'T12:00:00')) ||
      new Date(data.plannedDate + 'T12:00:00').getDate() !== Number(data.plannedDate.slice(-2)))) return false;
  if (data.reminderTime != null && (typeof data.reminderTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.reminderTime))) return false;
  for (const field of ['scheduleDuration', 'deletedAt', 'archivedAt']) {
    if (data[field] != null && (!Number.isFinite(data[field]) || data[field] < 1)) return false;
  }
  return data.scheduleDuration == null || (Number.isInteger(data.scheduleDuration) && data.scheduleDuration <= 1440);
}

function captureTaskSync(workspace, makeId) {
  const sync = workspace.cloudTaskSync;
  if (!sync?.enabled) return;
  for (const task of workspace.quests) {
    if (task.recurrenceId || !taskSyncId(task.id)) continue;
    const payload = taskSyncPayload(task);
    if (!validTaskSyncRecord({ id: task.id, payload })) continue;
    const fingerprint = JSON.stringify(payload);
    const pending = sync.pending[task.id];
    if (!pending && sync.acknowledged[task.id] === fingerprint) continue;
    if (JSON.stringify(pending?.payload) !== fingerprint) {
      sync.pending[task.id] = { id: task.id, operationId: makeId(), payload };
    }
  }
}

function acceptTaskSync(workspace, records, now = Date.now()) {
  const sync = workspace.cloudTaskSync;
  if (!sync?.enabled) return 0;
  let changed = 0;
  for (const record of records) {
    if (!validTaskSyncRecord(record)) throw Error('A cloud task is invalid. Sync stopped without applying this page.');
  }
  for (const record of records) {
    if (Object.hasOwn(sync.pending, record.id) || workspace.timer?.quest === record.id) continue;
    let task = workspace.quests.find(item => item.id === record.id);
    if (task?.recurrenceId) continue;
    const fingerprint = JSON.stringify(record.payload);
    if (!task) {
      task = { id: record.id, focus: 0, completed: null, created: now, project: null };
      workspace.quests.push(task);
    }
    if (JSON.stringify(taskSyncPayload(task)) !== fingerprint) {
      const scheduleChanged = task.plannedDate !== record.payload.plannedDate || task.reminderTime !== record.payload.reminderTime;
      for (const field of taskSyncFields) delete task[field];
      Object.assign(task, record.payload);
      if (scheduleChanged) delete task.reminderSentFor;
      changed++;
    }
    sync.acknowledged[record.id] = fingerprint;
  }
  return changed;
}

if (typeof module !== 'undefined') module.exports = { taskSyncPayload, validTaskSyncRecord, taskSyncId, captureTaskSync, acceptTaskSync };
