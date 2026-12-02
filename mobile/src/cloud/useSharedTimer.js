import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { readLiveTimer, commandLiveTimer } from './liveTimerClient';
import { applyLiveTimer } from '../../domain/live-timer';
import { makeId, timerAction, game } from '../../workspace';
import { reserveCloudUsage } from './budget';
export function useSharedTimer(workspace, cloud) {
  const current = useRef({ workspace, cloud }), remote = useRef(null), busy = useRef(false), issuing = useRef(false);
  const [message, setMessage] = useState(''), [foreground, setForeground] = useState(AppState.currentState === 'active');
  current.current = { workspace, cloud };
  const uid = cloud.user?.uid, enabled = !!(!workspace.data?.demoProfile && uid && workspace.data?.cloudWorkspaceSync?.enabled);
  useEffect(() => { const subscription = AppState.addEventListener('change', s => setForeground(s === 'active')); return () => subscription.remove(); }, []);
  function receive(snapshot) {
    const { workspace: w, cloud: c } = current.current, state = w.getCurrent();
    if (!state || c.user?.uid !== uid || state.cloudWorkspaceSync?.uid !== uid || !state.cloudWorkspaceSync.enabled) return;
    remote.current = snapshot;
    if (state.timer && !state.timer.shared || snapshot.timer?.quest && !state.quests.some(q => q.id === snapshot.timer.quest)) return;
    if (state.cloudWorkspaceSync.liveVersion === snapshot.version && state.timer?.id === snapshot.timer?.id) return;
    w.update(next => { applyLiveTimer(next, snapshot); if (snapshot.timer) next.mobileBreakReady = false; else if (snapshot.ended?.mode === 'focus') next.mobileBreakReady = true; }, { remote: true });
  }
  useEffect(() => {
    remote.current = null;
    if (!enabled || !foreground) return;
    let active = true, stop = () => {};
    reserveCloudUsage(1).then(() => { if (active) stop = onSnapshot(doc(db, 'users', uid, 'liveTimer', 'current'), snapshot => {
      if (!active) return;
      try { if (!snapshot.metadata.fromCache || snapshot.exists()) receive(readLiveTimer(snapshot)); } catch (error) { setMessage(error.message); }
    }, error => { if (active) setMessage(error.message); }); }).catch(error => setMessage(error.message));
    return () => { active = false; stop(); };
  }, [enabled, uid, foreground]);
  useEffect(() => { if (remote.current && enabled) receive(remote.current); }, [workspace.data, enabled]);
  async function send(command) {
    if (busy.current) throw Error('The shared timer is updating. Try again shortly.');
    busy.current = true;
    try {
      const result = await commandLiveTimer(uid, command);
      const w = current.current.workspace;
      if (current.current.cloud.user?.uid !== uid || w.getCurrent().cloudWorkspaceSync?.uid !== uid) return;
      await w.update(state => { if (state.cloudWorkspaceSync.liveCommand?.operationId === command.operationId) delete state.cloudWorkspaceSync.liveCommand; }, { remote: true });
      receive(result);
      setMessage(result.conflict ? 'Another device updated the timer. The latest session is shown.' : '');
      return !result.conflict;
    } finally { busy.current = false; }
  }
  async function perform(action, taskId) {
    const w = current.current.workspace, c = current.current.cloud, state = w.getCurrent();
    const starting = action === 'focus' || action === 'rest';
    if (!enabled || state.timer && !state.timer.shared || !state.timer?.shared && !['live', 'pending'].includes(c.status)) {
      await w.update((s, at) => timerAction(s, action, at, taskId)); return true;
    }
    if (!['live', 'pending'].includes(c.status)) throw Error('Reconnect to control the shared session. Local timers still work offline.');
    if (starting) {
      if (remote.current?.timer) { receive(remote.current); throw Error('Your shared session is already active.'); }
      if (action === 'focus') await w.update((s, at) => { const task = s.quests.find(q => q.id === taskId); if (!task || task.completed || task.deletedAt) throw Error('Choose an open task.'); game.commit(s, task, at); task.inProgress = true; });
      const until = Date.now() + 12000;
      while (Object.keys(w.getCurrent().cloudWorkspaceSync?.pending || {}).length) {
        if (current.current.cloud.user?.uid !== uid || !w.getCurrent().cloudWorkspaceSync?.enabled) throw Error('The account or sync setting changed.');
        if (Date.now() > until) throw Error('Wait for task sync before starting a shared timer, or start locally while offline.');
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    if (!remote.current) throw Error('The shared timer is still connecting.');
    if (current.current.cloud.user?.uid !== uid || !w.getCurrent().cloudWorkspaceSync?.enabled) throw Error('The account or sync setting changed.');
    const command = { action: starting ? 'start' : action === 'end' ? 'end' : action, version: remote.current.version, operationId: makeId(), issuedAt: Date.now() };
    if (starting) {
      const task = w.getCurrent().quests.find(q => q.id === taskId);
      Object.assign(command, { quest: task?.id || null, project: task?.project || null, mode: action, duration: w.getCurrent().settings[action] * game.MINUTE });
    }
    await w.update(s => { s.cloudWorkspaceSync.liveCommand = command; }, { remote: true });
    return send(command);
  }
  async function act(action, taskId) {
    if (issuing.current) throw Error('The timer is updating. Try again shortly.');
    issuing.current = true;
    try { return await perform(action, taskId); } finally { issuing.current = false; }
  }
  const pending = workspace.data?.cloudWorkspaceSync?.liveCommand;
  useEffect(() => {
    if (!enabled || !foreground || cloud.status !== 'live' || !pending || busy.current || issuing.current) return;
    send(pending).catch(error => setMessage(error.message));
  }, [enabled, foreground, cloud.status, pending?.operationId]);
  const timer = workspace.data?.timer;
  useEffect(() => {
    if (!enabled || !foreground || !timer?.shared || timer.started == null) return;
    const timeout = setTimeout(() => act('expire').catch(error => setMessage(error.message)), Math.max(0, timer.started + timer.remaining - Date.now()));
    return () => clearTimeout(timeout);
  }, [enabled, foreground, timer?.sharedVersion, timer?.started, timer?.remaining]);
  return { act, message, clearMessage: () => setMessage('') };
}
