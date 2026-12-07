'use strict';

function sharedSessionKey(session) {
  return session.sharedSessionId ? 'shared:' + session.sharedSessionId + ':' + session.segment : JSON.stringify([session.quest, session.mode, session.start]);
}
function validLiveTimer(value) {
  if (value === null) return true;
  return value && typeof value.id === 'string' && /^[A-Za-z0-9_-]{1,180}$/.test(value.id) && value.shared === true &&
    ['focus', 'rest'].includes(value.mode) && (value.quest === null || typeof value.quest === 'string') &&
    Number.isFinite(value.created) && (value.started === null || Number.isFinite(value.started)) &&
    Number.isFinite(value.duration) && value.duration > 0 && value.duration <= 86400000 &&
    Number.isFinite(value.remaining) && value.remaining >= 0 && value.remaining <= value.duration &&
    Number.isInteger(value.segment) && value.segment >= 0 && (value.project == null || typeof value.project === 'string');
}
function liveTimerTransition(current, action, input, now, makeId) {
  if (!['start', 'pause', 'resume', 'end', 'expire'].includes(action)) throw Error('Unknown shared timer action.');
  if (input.project != null && (typeof input.project !== 'string' || input.project.length > 180)) throw Error('Invalid shared timer project.');
  if (!validLiveTimer(current.timer ?? null)) throw Error('The shared timer needs checking.');
  const previous = current.timer;
  if (action === 'start') {
    if (previous) throw Error('A shared session is already active.');
    if (!['focus', 'rest'].includes(input.mode) || !Number.isFinite(input.duration) || input.duration < 1000 || input.duration > 86400000 ||
        (input.mode === 'focus' && (typeof input.quest !== 'string' || !input.quest))) throw Error('Invalid shared timer.');
    return { timer: { id: makeId(), shared: true, quest: input.mode === 'focus' ? input.quest : null, mode: input.mode,
      project: input.project ?? null, created: now, started: now, duration: input.duration, remaining: input.duration, segment: 0 }, lastSegment: null, ended: null };
  }
  if (!previous) return current;
  const timer = { ...previous }; delete timer.sharedVersion;
  if (timer.mode === 'focus' && timer.project == null && (input.project || input.sleepTimer?.project)) timer.project = input.project || input.sleepTimer.project;
  if (action === 'expire' && (timer.started === null || now < timer.started + timer.remaining)) return current;
  if (action === 'resume') {
    if (timer.started !== null) return current;
    timer.started = Math.max(now, timer.created + timer.segment + 1); timer.segment++;
    return { ...current, timer, ended: null };
  }
  let lastSegment = current.lastSegment ?? null;
  if (timer.started !== null) {
    const duration = Math.max(0, Math.min(timer.remaining, now - timer.started));
    if (duration > 0) lastSegment = { quest: timer.quest, mode: timer.mode, start: timer.started, duration,
      project: timer.project ?? null, sharedSessionId: timer.id, segment: timer.segment };
    timer.remaining -= duration; timer.started = null;
  }
  const ended = action === 'end' || action === 'expire' || timer.remaining === 0;
  return { timer: ended ? null : timer, lastSegment,
    ended: ended ? { id: timer.id, mode: timer.mode, at: action === 'expire' ? previous.started + previous.remaining : now,
      reason: action === 'expire' || timer.remaining === 0 ? 'complete' : 'ended', trigger: action } : null };
}

function applyLiveTimer(state, snapshot) {
  if (!snapshot || !validLiveTimer(snapshot.timer ?? null)) throw Error('The shared timer could not be read.');
  const rawSegment = snapshot.lastSegment;
  const knownSegment = rawSegment && state.sessions.find(s => sharedSessionKey(s) === sharedSessionKey(rawSegment));
  const segment = rawSegment && { ...rawSegment, project: rawSegment.project ?? knownSegment?.project ?? state.quests.find(q => q.id === rawSegment.quest)?.project ?? null };
  if (segment) {
    if (!Number.isFinite(segment.start) || !Number.isFinite(segment.duration) || segment.duration < 0 || typeof segment.sharedSessionId !== 'string' || !Number.isInteger(segment.segment)) throw Error('Invalid shared focus interval.');
    const key = sharedSessionKey(segment);
    const previous = state.sessions.find(s => sharedSessionKey(s) === key);
    if (!previous) {
      state.sessions.push(JSON.parse(JSON.stringify(segment)));
      const task = segment.mode === 'focus' && state.quests.find(q => q.id === segment.quest);
      if (task) task.focus += segment.duration;
    } else if (previous.duration !== segment.duration || previous.project !== segment.project) {
      const task = segment.mode === 'focus' && state.quests.find(q => q.id === segment.quest);
      if (task) task.focus = Math.max(0, task.focus + segment.duration - previous.duration);
      Object.assign(previous, segment);
    }
  }
  state.timer = snapshot.timer ? { ...snapshot.timer,
    project: snapshot.timer.project ?? (state.timer?.id === snapshot.timer.id ? state.timer.project : null) ?? state.quests.find(q => q.id === snapshot.timer.quest)?.project ?? null,
    sharedVersion: snapshot.version } : null;
  state.cloudWorkspaceSync.liveVersion = snapshot.version;
}
if (typeof module !== 'undefined') module.exports = { sharedSessionKey, validLiveTimer, liveTimerTransition, applyLiveTimer };
