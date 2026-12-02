import AsyncStorage from '@react-native-async-storage/async-storage';
const key = '@wayfarer/mobile-cloud-budget-v1';
let queue = Promise.resolve();
export function reserveCloudUsage(reads = 0, writes = 0) {
  const next = queue.catch(() => {}).then(async () => {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
    const saved = JSON.parse(await AsyncStorage.getItem(key) || 'null');
    const usage = saved?.day === day ? saved : { day, reads: 0, writes: 0 };
    if (usage.reads + reads > 3000 || usage.writes + writes > 1500)
      throw Error('Mobile preview cloud allowance reached. Your work is saved locally. Try again after the daily reset.');
    usage.reads += reads; usage.writes += writes;
    await AsyncStorage.setItem(key, JSON.stringify(usage));
  });
  queue = next;
  return next;
}
