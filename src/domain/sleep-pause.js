'use strict';
const sleepTimerKey = timer => timer?.shared ? timer.id : timer?.created;
function makeSleepPause(state, at, makeId) {
  const timer = state?.timer;
  if (!timer || timer.started === null || !Number.isFinite(timer.started)) return null;
  const original = JSON.parse(JSON.stringify(timer));
  const event = { id: makeId(), at, timer: original };
  if (timer.shared) event.command = { action: 'sleep', version: timer.sharedVersion, operationId: makeId(), issuedAt: at,
    sleepAt: at, sleepTimer: original };
  return event;
}
function applySleepPause(state, event) {
  if (!event?.timer || !Number.isFinite(event.at)) return false;
  const original = event.timer, current = state.timer;
  if (current && sleepTimerKey(current) !== sleepTimerKey(original)) return false;
  const duration = Math.max(0, Math.min(original.remaining, event.at - original.started));
  const segment = { quest: original.quest, mode: original.mode, start: original.started, duration };
  if (Object.hasOwn(original, 'project')) segment.project = original.project;
  if (original.shared) Object.assign(segment, { sharedSessionId: original.id, segment: original.segment });
  const index = state.sessions.findIndex(s => original.shared ? s.sharedSessionId === original.id && s.segment === original.segment :
    !s.sharedSessionId && s.quest === original.quest && s.mode === original.mode && s.start === original.started);
  const previousDuration = index < 0 ? 0 : state.sessions[index].duration;
  if (index >= 0) { if (duration > 0) state.sessions[index] = segment; else state.sessions.splice(index, 1); }
  else if (duration > 0) state.sessions.push(segment);
  const task = original.mode === 'focus' && state.quests.find(q => q.id === original.quest);
  if (task) task.focus = Math.max(0, task.focus + duration - previousDuration);
  state.timer = { ...original, started: null, remaining: original.remaining - duration };
  if (event.command && state.cloudWorkspaceSync) state.cloudWorkspaceSync.liveCommand = JSON.parse(JSON.stringify(event.command));
  return true;
}
// A shared session cannot be resumed through Firestore while disconnected. Keep
// its sleep pause queued, then continue the remaining time as a local session.
// The shared session is closed after the pause reaches the server.
function resumeSleepingSharedTimerLocally(state, now) {
  const timer = state?.timer, sync = state?.cloudWorkspaceSync;
  if (!timer?.shared || timer.started !== null || sync?.liveCommand?.action !== 'sleep') return false;
  sync.liveCleanup = { timerId: timer.id };
  state.timer = { quest: timer.quest, mode: timer.mode, project: timer.project ?? null,
    created: now, started: now, duration: timer.remaining, remaining: timer.remaining };
  return true;
}
if (typeof module !== 'undefined') module.exports = { makeSleepPause, applySleepPause, resumeSleepingSharedTimerLocally };
