'use strict';
function clockState(data) {
  return data.clock ??= {
    timer: {
      duration: 300000,
      remaining: 300000,
      endsAt: null
    },
    stopwatch: {
      elapsed: 0,
      startedAt: null
    },
    alarms: []
  };
}
function clockTimerRemaining(timer, now) {
  return Math.max(0, timer.endsAt === null ? timer.remaining : timer.endsAt - now);
}
function clockStopwatchElapsed(stopwatch, now) {
  return stopwatch.elapsed + (stopwatch.startedAt === null ? 0 : Math.max(0, now - stopwatch.startedAt));
}
function nextAlarmOccurrence(time, weekdays, from, after) {
  const date = new Date(from);
  date.setHours(12, 0, 0, 0);
  const [hours, minutes] = time.split(':').map(Number);
  for (let offset = 0; offset <= 7; offset++) {
    if (weekdays.includes(date.getDay())) {
      const candidate = new Date(date);
      candidate.setHours(hours, minutes, 0, 0);
      if (+candidate > after) return +candidate;
    }
    date.setDate(date.getDate() + 1);
  }
  return NaN;
}
function collectClockAlerts(clock, now) {
  const alerts = [];
  if (clock.timer.endsAt !== null && clock.timer.endsAt <= now) {
    clock.timer.remaining = 0;
    clock.timer.endsAt = null;
    alerts.push({
      title: 'Countdown complete',
      body: 'Your Clock timer ended.'
    });
  }
  for (const alarm of clock.alarms) {
    if (alarm.enabled === false || alarm.rang || alarm.at > now) continue;
    if (alarm.weekdays?.length) alarm.at = nextAlarmOccurrence(alarm.time, alarm.weekdays, now, now);else alarm.rang = true;
    alerts.push({
      title: 'Alarm',
      body: alarm.label || 'Your Clock alarm is due.',
      sound: alarm.sound ?? 'bell'
    });
  }
  return alerts;
}
module.exports = { clockState, clockTimerRemaining, clockStopwatchElapsed, nextAlarmOccurrence, collectClockAlerts };
