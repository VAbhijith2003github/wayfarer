import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { liveTimerTransition, validLiveTimer, sharedSessionKey } from '../../domain/live-timer';
import { workspaceKey } from '../../domain/workspace-sync';
import { makeId } from '../../workspace';
import { reserveCloudUsage } from './budget';
export function readLiveTimer(snapshot) {
  if (!snapshot.exists()) return { timer: null, version: null, lastSegment: null, ended: null };
  const value = JSON.parse(snapshot.data().payload);
  if (!validLiveTimer(value.timer ?? null)) throw Error('The shared timer is invalid.');
  return { ...value, version: snapshot.data().version || null };
}
export async function commandLiveTimer(uid, command) {
  return runTransaction(db, async transaction => {
    await reserveCloudUsage(2, 3);
    const target = doc(db, 'users', uid, 'liveTimer', 'current'), marker = doc(db, 'users', uid, 'liveTimerOperations', command.operationId);
    const prior = await transaction.get(marker), current = readLiveTimer(await transaction.get(target));
    if (prior.exists()) {
      if (prior.data().command !== JSON.stringify(command)) throw Error('Timer operation identity mismatch.');
      return { ...current, replayed: true };
    }
    if (current.version !== command.version || ['start', 'resume'].includes(command.action) && Date.now() - command.issuedAt > 90000) return { ...current, conflict: true };
    const next = liveTimerTransition(current, command.action, command, Date.now(), () => command.operationId);
    if (next === current) return current;
    const value = { timer: next.timer, lastSegment: next.lastSegment, ended: next.ended }, version = makeId();
    transaction.set(target, { payload: JSON.stringify(value), version });
    if (value.lastSegment && JSON.stringify(value.lastSegment) !== JSON.stringify(current.lastSegment)) {
      const key = sharedSessionKey(value.lastSegment), record = { id: workspaceKey('session', key), kind: 'session', key, data: { value: value.lastSegment } };
      transaction.set(doc(db, 'users', uid, 'workspaceRecords', record.id), { payload: JSON.stringify(record), operationId: command.operationId, modifiedAt: serverTimestamp() });
    }
    transaction.set(marker, { command: JSON.stringify(command), createdAt: serverTimestamp() });
    return { ...value, version };
  });
}
