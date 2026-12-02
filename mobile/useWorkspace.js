import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { game, maintain, readWorkspace, writeWorkspace, remainingMs } from './workspace';
import { captureWorkspaceSync } from './domain/workspace-sync';
import { makeId } from './workspace';
import { readChunks, writeChunks } from './storageProtocol';
import { createDemoProfile } from './demoProfile';

const key = '@wayfarer/workspace-v1';
const profileKey = '@wayfarer/selected-preview-profile';
const mainPrefix = '@wayfarer/workspace-chunks-v2', demoPrefix = '@wayfarer/demo-six-months-v1';

export function useWorkspace() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const current = useRef(null);
  const queue = useRef(Promise.resolve());
  const lastDay = useRef(null);
  const lastMinute = useRef(null);
  const activePrefix = useRef(mainPrefix);

  function persist(state) {
    const contents = writeWorkspace(state);
    const prefix = activePrefix.current;
    queue.current = queue.current.catch(() => {}).then(() => writeChunks(AsyncStorage, contents, prefix));
    queue.current.then(() => setError(''), () => setError('Changes could not be saved on this device.'));
  }

  function update(change, { remote = false } = {}) {
    if (!current.current) return;
    if (remote && current.current.demoProfile) return;
    const timestamp = Date.now();
    const next = JSON.parse(JSON.stringify(current.current));
    const changed = remote ? false : maintain(next, timestamp);
    if (change(next, timestamp) === false && !changed) return;
    if (!remote && !next.demoProfile) captureWorkspaceSync(next, makeId);
    current.current = next;
    setData(next);
    setNow(timestamp);
    persist(next);
    return queue.current;
  }

  useEffect(() => {
    let active = true;
    (async () => {
      const selected = await AsyncStorage.getItem(profileKey);
      activePrefix.current = selected === 'main' ? mainPrefix : demoPrefix;
      const value = await readChunks(AsyncStorage, activePrefix.current);
      return value ?? (selected === 'main' ? await AsyncStorage.getItem(key) : writeWorkspace(createDemoProfile()));
    })().then(value => {
      if (!active) return;
      const state = readWorkspace(value);
      const timestamp = Date.now();
      lastDay.current = game.dayInfo(state, timestamp).key;
      if (maintain(state, timestamp) || state.demoProfile) {
        if (!state.demoProfile) captureWorkspaceSync(state, makeId);
        persist(state);
      }
      current.current = state;
      setData(state);
      setNow(timestamp);
    }).catch(() => {
      if (active) setError('The saved workspace could not be opened. Relaunch Wayfarer to retry.');
    });

    function refresh(force = false) {
      const state = current.current;
      if (!state) return;
      const timestamp = Date.now();
      const day = game.dayInfo(state, timestamp).key;
      const timer = state.timer;
      const minuteChanged = lastMinute.current !== Math.floor(timestamp / 60000);
      lastMinute.current = Math.floor(timestamp / 60000);
      const clockDue = state.clock?.timer.endsAt != null && state.clock.timer.endsAt <= timestamp || state.clock?.alarms.some(a => a.enabled !== false && !a.rang && a.at <= timestamp);
      if (force || minuteChanged || day !== lastDay.current || clockDue || (timer?.started != null && remainingMs(timer, timestamp) === 0)) {
        lastDay.current = day;
        update(() => false);
      }
      if (force || timer?.started != null || state.clock?.timer.endsAt != null || state.clock?.stopwatch.startedAt != null) setNow(timestamp);
      else setNow(previous => Math.floor(previous / 1000) === Math.floor(timestamp / 1000) ? previous : timestamp);
    }

    const interval = setInterval(refresh, 500);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh(true);
    });
    return () => {
      active = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  async function restore(contents) {
    const next = readWorkspace(contents);
    if (!!next.demoProfile !== !!current.current?.demoProfile) throw Error('Switch to the matching preview profile before restoring this backup.');
    if (next.cloudWorkspaceSync?.uid && next.cloudWorkspaceSync.uid !== '87xIyB3vhoSuZQ8dr6RzsCSJ8rP2') throw Error('Only college test-workspace backups can be used in this preview.');
    if (current.current?.timer) throw Error('End the active timer before restoring a backup.');
    await writeChunks(AsyncStorage, writeWorkspace(current.current), '@wayfarer/before-restore-v1');
    // Backup sync credentials/queues never bind a new workspace automatically.
    delete next.cloudWorkspaceSync;
    if (next.timer?.shared) next.timer = null;
    current.current = next; setData(next); setNow(Date.now()); persist(next);
    return queue.current;
  }
  async function recoveryCopy() {
    const contents = await readChunks(AsyncStorage, '@wayfarer/before-restore-v1');
    if (!contents) throw Error('No recovery copy yet. One is created before the first backup restore.');
    return readWorkspace(contents);
  }
  async function selectProfile(profile) {
    if (current.current?.timer) throw Error('End the preview timer before switching profiles.');
    await queue.current;
    const prefix = profile === 'demo' ? demoPrefix : mainPrefix;
    let contents = await readChunks(AsyncStorage, prefix);
    if (!contents && profile !== 'demo') contents = await AsyncStorage.getItem(key);
    const next = profile === 'demo' && !contents ? createDemoProfile() : readWorkspace(contents);
    await writeChunks(AsyncStorage, writeWorkspace(next), prefix);
    await AsyncStorage.setItem(profileKey, profile === 'demo' ? 'demo' : 'main');
    activePrefix.current = prefix; current.current = next; setData(next); setNow(Date.now()); setError('');
  }
  return { data, error, now, update, restore, recoveryCopy, selectProfile, getCurrent: () => current.current, flushed: () => queue.current, retrySave: () => current.current && persist(current.current) };
}
