import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { onAuthStateChanged, signInWithEmailAndPassword, signInWithCustomToken, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { getGoogleCredential, googleAvailable } from './google';
import { collection, query, limit, onSnapshot, writeBatch, doc, serverTimestamp, enableNetwork, disableNetwork } from 'firebase/firestore';
import { useNetInfo } from '@react-native-community/netinfo';
import { auth, db } from './firebase';
import { TEST_UID, enableSync, decodeRecord, acknowledge, acceptWorkspaceSync } from './protocol';
import { makeId } from '../../workspace';
import { reserveCloudUsage } from './budget';

export function useCloudAccount(workspace) {
  const network = useNetInfo();
  const online = network.isConnected !== false && network.isInternetReachable !== false;
  const [user, setUser] = useState(null), [status, setStatus] = useState('local'), [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0), [ready, setReady] = useState(false), [foreground, setForeground] = useState(AppState.currentState === 'active');
  const current = useRef(workspace), busy = useRef(false), generation = useRef(0);
  const deferred = useRef(new Map());
  current.current = workspace;
  const sync = workspace.data?.cloudWorkspaceSync;
  const enabled = Boolean(!workspace.data?.demoProfile && user && sync?.enabled && sync.uid === user.uid);
  useEffect(() => { (online && enabled ? enableNetwork(db) : disableNetwork(db)).catch(error => setMessage(error.message)); }, [online, enabled]);
  useEffect(() => onAuthStateChanged(auth, account => {
    if (account && account.uid !== TEST_UID) {
      setMessage('Use the college test account for this mobile preview.');
      signOut(auth).catch(() => {}); setUser(null); return;
    }
    setUser(account ? { uid: account.uid, email: account.email } : null);
  }), []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    const owner = ++generation.current;
    deferred.current.clear();
    setReady(false); busy.current = false;
    if (!enabled || !foreground) return;
    let active = true;
    setStatus('connecting');
    let stop = () => {};
    let initialReadAccounted = false;
    // Reserve the bounded query before opening it, then charge its actual
    // initial result. Later server changes consume only their changed records.
    reserveCloudUsage(1001).then(() => {
      if (!active) return;
      stop = onSnapshot(query(collection(db, 'users', user.uid, 'workspaceRecords'), limit(1001)), { includeMetadataChanges: true }, async snapshot => {
      if (!active) return;
      if (snapshot.size > 1000) { stop(); setStatus('error'); setMessage('Workspace exceeds this preview’s 1,000-record limit.'); return; }
      try {
        if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
          const reads = initialReadAccounted ? snapshot.docChanges().length : Math.max(1, snapshot.size) - 1001;
          initialReadAccounted = true;
          await reserveCloudUsage(reads);
          if (!active) return;
        }
        const records = snapshot.docChanges().filter(change => change.type !== 'removed').map(change => {
          const record = decodeRecord(change.doc.data());
          if (record.id !== change.doc.id) throw Error('Cloud record identity does not match.');
          return record;
        });
        for (const record of records) {
          const state = current.current.getCurrent();
          if (record.kind === 'task' && state.timer?.quest === record.key && !state.cloudWorkspaceSync.pending[record.id]) deferred.current.set(record.id, record);
        }
        if (records.length) current.current.update(state => acceptWorkspaceSync(state, records), { remote: true });
        if (!snapshot.metadata.fromCache) setReady(true);
        setStatus(snapshot.metadata.fromCache ? 'offline' : snapshot.metadata.hasPendingWrites ? 'pending' : 'live');
      } catch (error) { stop(); setStatus('error'); setMessage(error.message); }
    }, error => { if (active) { setStatus('error'); setMessage(error.code === 'resource-exhausted' ? 'Cloud usage limit reached. Your work remains saved here. Retry later.' : error.message); } });
    }).catch(error => { if (active) { setStatus('error'); setMessage(error.message); } });
    return () => { active = false; stop(); if (generation.current === owner) generation.current++; };
  }, [enabled, user?.uid, attempt, foreground]);
  useEffect(() => {
    if (!enabled || !deferred.current.size) return;
    const records = [];
    for (const [id, record] of deferred.current) {
      if (sync.pending[id]) { deferred.current.delete(id); continue; }
      if (workspace.data.timer?.quest === record.key) continue;
      records.push(record); deferred.current.delete(id);
    }
    if (records.length) current.current.update(state => acceptWorkspaceSync(state, records), { remote: true });
  }, [enabled, workspace.data]);
  useEffect(() => {
    if (!enabled || !online || !ready || busy.current || !foreground || status === 'error') return;
    const records = Object.values(sync.pending);
    if (!records.length) return;
    const owner = generation.current;
    const timeout = setTimeout(async () => {
      busy.current = true;
      try {
        await current.current.flushed();
        for (let offset = 0; offset < records.length; offset += 20) {
          if (generation.current !== owner) return;
          const part = records.slice(offset, offset + 20), batch = writeBatch(db);
          await reserveCloudUsage(0, part.length);
          for (const { operationId, ...record } of part) batch.set(doc(db, 'users', user.uid, 'workspaceRecords', record.id), {
            payload: JSON.stringify(record), operationId, modifiedAt: serverTimestamp(),
          });
          setStatus('pending');
          await batch.commit();
          if (generation.current !== owner) return;
          await current.current.update(state => acknowledge(state, part), { remote: true });
        }
        setStatus('live');
      } catch (error) { if (generation.current === owner) { setStatus('error'); setMessage(error.message); } }
      finally { if (generation.current === owner) busy.current = false; }
    }, 750);
    return () => clearTimeout(timeout);
  }, [enabled, online, ready, workspace.data, user?.uid, foreground, status]);
  async function login(email, password) {
    setMessage('');
    try { await signInWithEmailAndPassword(auth, email.trim(), password); }
    catch { throw Error('Could not sign in. Check your details and connection.'); }
  }
  return { user, status: enabled && !online ? 'offline' : status, message, login, googleAvailable, google: async () => signInWithCustomToken(auth, await getGoogleCredential()),
    enable: () => current.current.update(state => enableSync(state, user.uid, makeId)),
    retry: () => { setMessage(''); setAttempt(value => value + 1); },
    logout: async () => {
      await current.current.update(state => { if (state.cloudWorkspaceSync) state.cloudWorkspaceSync.enabled = false; }, { remote: true });
      await signOut(auth);
    },
    reset: email => sendPasswordResetEmail(auth, email.trim()),
  };
}
