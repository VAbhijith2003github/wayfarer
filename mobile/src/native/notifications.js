import { useEffect, useRef, useState } from 'react';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { taskReminderTime } from '../../domain/task-reminders';
import { notify } from '../../features';
import { game, makeId } from '../../workspace';
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
export async function enableNotifications() {
  await Notifications.setNotificationChannelAsync('wayfarer-alerts', { name: 'Wayfarer alerts', importance: Notifications.AndroidImportance.HIGH });
  await Notifications.setNotificationCategoryAsync('wayfarer-alarm', [{ identifier: 'stop', buttonTitle: 'Stop alarm' }, { identifier: 'snooze', buttonTitle: 'Snooze' }]);
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw Error('Notification permission was not granted. You can enable it in Android Settings.');
}
function snooze(state, id, now) {
  const alarm = state.clock?.alarms.find(a => a.id === id);
  if (alarm) state.clock.alarms.push({ ...alarm, id: makeId(), weekdays: [], at: now + (alarm.snooze || 10) * 60000, rang: false, enabled: true, snoozed: true });
  state.ringingAlarm = null;
}
export function useNativeReminders(workspace) {
  const current = useRef(workspace), [message, setMessage] = useState(''); current.current = workspace;
  const state = workspace.data, now = Date.now();
  const plan = [];
  const bell = state?.settings.timerChime === false ? null : ['bell', 'soft', 'bright', 'marimba', 'digital', 'sunrise', 'pulse'].includes(state?.settings.notificationBell) ? state.settings.notificationBell : 'bell';
  const add = (id, at, title, body, data = {}, sound = bell) => { if (at > now) plan.push({ id: 'wayfarer-mobile:' + id, at, title, body, data, sound }); };
  if (state?.settings.nativeNotifications) {
    for (const task of state.quests) if (!task.completed && !task.archivedAt && !task.deletedAt && !task.recurrenceHidden) add('task:' + task.id, taskReminderTime(task) - (state.settings.taskReminderLead ?? 10) * 60000, 'Task reminder', task.title, { taskId: task.id });
    const timer = state.timer;
    if (timer?.started != null) add('focus:' + timer.created, timer.started + timer.remaining, timer.mode === 'focus' ? 'Focus complete' : 'Break complete', timer.mode === 'focus' ? 'Take a break when you’re ready.' : 'Ready for another focus session?');
    if (state.clock?.timer.endsAt) add('clock-timer', state.clock.timer.endsAt, 'Countdown complete', 'Your Clock timer ended.');
    for (const alarm of state.clock?.alarms || []) if (alarm.enabled !== false && !alarm.rang) {
      if (alarm.weekdays?.length) for (const weekday of alarm.weekdays) {
        const [hour, minute] = alarm.time.split(':').map(Number);
        plan.push({ id: `wayfarer-mobile:alarm:${alarm.id}:${weekday}`, title: 'Alarm', body: alarm.label, weekly: { weekday: weekday + 1, hour, minute }, data: { alarmId: alarm.id }, sound: ['morning', 'cascade', 'wake'].includes(alarm.sound) ? alarm.sound : 'morning' });
      } else add('alarm:' + alarm.id, alarm.at, 'Alarm', alarm.label, { alarmId: alarm.id }, ['morning', 'cascade', 'wake'].includes(alarm.sound) ? alarm.sound : 'morning');
    }
    if (state.settings.dailyReminder && /^\d\d:\d\d$/.test(state.settings.reminderTime || '')) {
      const [hour, minute] = state.settings.reminderTime.split(':').map(Number);
      plan.push({ id: 'wayfarer-mobile:daily', title: 'Today’s plan', body: 'Open Wayfarer to review today’s tasks.', daily: { hour, minute }, data: { route: 'Today' }, sound: bell });
    }
  }
  const desired = JSON.stringify(plan.sort((a, b) => (a.at || 0) - (b.at || 0)).slice(0, 60));
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    queue.current = queue.current.catch(() => {}).then(async () => {
      const expected = JSON.parse(desired), targets = new Set(expected.map(p => p.id));
      const previous = await Notifications.getAllScheduledNotificationsAsync();
      for (const old of previous) if (old.identifier.startsWith('wayfarer-mobile:') && !targets.has(old.identifier)) await Notifications.cancelScheduledNotificationAsync(old.identifier);
      for (const item of expected) {
        const fingerprint = JSON.stringify(item), old = previous.find(p => p.identifier === item.id);
        if (old?.content.data?.fingerprint === fingerprint) continue;
        if (old) await Notifications.cancelScheduledNotificationAsync(item.id);
        const sound = item.sound ? Constants.expoGoConfig ? 'default' : item.sound + '.wav' : null;
        const channelId = 'wayfarer-' + (item.data.alarmId ? 'alarm-' : 'bell-') + (item.sound || 'silent');
        await Notifications.setNotificationChannelAsync(channelId, { name: item.data.alarmId ? 'Alarm · ' + item.sound : 'Notification · ' + (item.sound || 'silent'), importance: Notifications.AndroidImportance.HIGH, sound });
        await Notifications.scheduleNotificationAsync({ identifier: item.id, content: { title: item.title, body: item.body, sound: sound || undefined, categoryIdentifier: item.data.alarmId ? 'wayfarer-alarm' : undefined, data: { ...item.data, fingerprint } },
          trigger: item.weekly ? { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, ...item.weekly, channelId } : item.daily ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...item.daily, channelId } : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(item.at), channelId },
        });
      }
      setMessage('');
    });
    queue.current.catch(error => setMessage(error.message));
  }, [desired]);
  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(notification => {
      const content = notification.request.content;
      current.current.update((s, at) => {
        if (!(s.notifications || []).some(n => n.title === content.title && n.body === content.body && Math.abs(n.at - at) < 5000)) notify(s, content.title, content.body, at, content.data);
        if (content.data.alarmId) s.ringingAlarm = { title: 'Alarm', body: content.body, at, alarmId: content.data.alarmId, sound: s.clock?.alarms.find(a => a.id === content.data.alarmId)?.sound || 'morning' };
      });
    });
    const response = Notifications.addNotificationResponseReceivedListener(event => {
      const id = event.notification.request.content.data.alarmId;
      if (event.actionIdentifier === 'stop') current.current.update(s => { s.ringingAlarm = null; });
      if (event.actionIdentifier === 'snooze') current.current.update((s, at) => snooze(s, id, at));
    });
    return () => { received.remove(); response.remove(); };
  }, []);
  const dismissAlarm = async () => {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(presented.filter(n => n.request.content.data?.alarmId).map(n => Notifications.dismissNotificationAsync(n.request.identifier)));
  };
  return { available: true, message, dismissAlarm };
}
