'use strict';

function clockState(data) {
  return data.clock ??= {
    timer: { duration: 300000, remaining: 300000, endsAt: null },
    stopwatch: { elapsed: 0, startedAt: null },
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
    alerts.push({ title: 'Countdown complete', body: 'Your Clock timer ended.' });
  }
  for (const alarm of clock.alarms) {
    if (alarm.enabled === false || alarm.rang || alarm.at > now) continue;
    if (alarm.weekdays?.length) alarm.at = nextAlarmOccurrence(alarm.time, alarm.weekdays, now, now);
    else alarm.rang = true;
    alerts.push({ title: 'Alarm', body: alarm.label || 'Your Clock alarm is due.', sound: alarm.sound ?? 'bell' });
  }
  return alerts;
}

const clockFormat = seconds => [
  Math.floor(seconds / 3600),
  Math.floor(seconds / 60) % 60,
  seconds % 60
].map(part => String(part).padStart(2, '0')).join(':');

const alarmWeekdays = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];

function alarmTimeMarkup(at) {
  return appTimeFormatter().formatToParts(at).map(({ type, value }) => type === 'dayPeriod' ?
    `<span class="alarm-period">${escapeHtml(value)}</span>` : escapeHtml(value)).join('');
}

function clockAlarms(clock) {
  return [...clock.alarms].sort((a, b) => Number(a.rang) - Number(b.rang) || a.at - b.at).map(alarm =>
    `<div class="clock-alarm${alarm.rang || alarm.enabled === false ? ' clock-alarm-past' : ''}">
      <div class="clock-alarm-top"><time datetime="${new Date(alarm.at).toISOString()}">${alarmTimeMarkup(alarm.at)}</time>
      <button type="button" class="clock-alarm-switch" role="switch" aria-checked="${!alarm.rang && alarm.enabled !== false}" aria-label="Enable ${escapeHtml(alarm.label || 'alarm')}" data-action="clock-toggle-alarm" data-id="${escapeHtml(alarm.id)}" ${alarm.rang ? 'disabled' : ''}></button></div>
      <div><strong>${escapeHtml(alarm.label || 'Alarm')}</strong>
      <div class="muted small">${alarm.rang ? 'Rang ' : alarm.enabled === false ? 'Off · ' : 'Next · '}${escapeHtml(alarmDateFormat.format(alarm.at))}</div></div>
      ${alarm.weekdays?.length ? `<div class="alarm-day-markers" aria-label="Repeat days">${alarmWeekdays.map(([day, label]) =>
        `<span class="${alarm.weekdays.includes(day) ? 'selected' : ''}" aria-label="${label}${alarm.weekdays.includes(day) ? ' selected' : ' not selected'}">${label}</span>`).join('')}</div>` : '<div class="alarm-once muted small">One-time alarm</div>'}
      <div class="actions alarm-card-actions">${button('clock-edit-alarm', 'Edit', alarm.id)}${button('clock-delete-alarm', 'Remove', alarm.id)}</div></div>`
  ).join('') || '<p class="muted small">No alarms set.</p>';
}

const clockViews = { local: 'Clock', timer: 'Timer', stopwatch: 'Stopwatch', alarms: 'Alarms' };
let clockView = 'local';
const alarmDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const localDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });

function clockPage(now) {
  const { timer, stopwatch, alarms } = clockState(state);
  const minutes = Math.floor(timer.duration / 60000);
  const seconds = Math.floor(timer.duration / 1000) % 60;
  const running = timer.endsAt !== null;
  return heading('', 'Clock', '') + `<div class="clock-layout">
    <div class="clock-switch" role="group" aria-label="Clock view">${Object.entries(clockViews).map(([key,label]) => `<button type="button" data-action="clock-view" data-id="${key}" aria-pressed="${clockView === key}">${label}</button>`).join('')}</div>
    <section class="card clock-card clock-local" data-clock-panel="local" ${clockView === 'local' ? '' : 'hidden'}>
      <div class="clock-face" aria-hidden="true">
        ${Array.from({ length: 12 }, (_, index) => `<i class="clock-face-mark${index % 3 === 0 ? ' is-quarter' : ''}"></i>`).join('')}
        <i id="clock-hour-hand" class="clock-hand clock-hand-hour"></i>
        <i id="clock-minute-hand" class="clock-hand clock-hand-minute"></i>
        <i id="clock-second-hand" class="clock-hand clock-hand-second"></i>
      </div>
      <div class="clock-local-copy">
        <h2>Local time</h2>
        <time id="clock-local-time" class="clock-display"></time>
        <p id="clock-local-date" class="muted"></p>
      </div>
    </section>
    <section class="card clock-card clock-chronograph" data-clock-panel="timer" ${clockView === 'timer' ? '' : 'hidden'}>
      <h2>Countdown timer</h2>
      <output id="clock-countdown" class="clock-display" aria-label="Countdown remaining" aria-live="off"></output>
      <progress id="clock-countdown-progress" class="clock-countdown-progress" max="100" value="0" aria-label="Countdown progress"></progress>
      <form id="clock-timer-form" class="clock-form clock-timer-controls">
        <label>Minutes<input name="minutes" type="number" min="0" max="999" value="${minutes}" required ${running ? 'disabled' : ''}></label>
        <label>Seconds<input name="seconds" type="number" min="0" max="59" value="${seconds}" required ${running ? 'disabled' : ''}></label>
        ${running ? button('clock-pause-timer', 'Pause', '', true) : '<button class="primary" type="submit">' +
          (timer.remaining > 0 && timer.remaining < timer.duration ? 'Resume' : 'Start') + '</button>'}
        ${button('clock-reset-timer', 'Reset')}
      </form>
    </section>
    <section class="card clock-card clock-chronograph" data-clock-panel="stopwatch" ${clockView === 'stopwatch' ? '' : 'hidden'}>
      <h2>Stopwatch</h2>
      <output id="clock-stopwatch" class="clock-display" aria-label="Elapsed time" aria-live="off"></output>
      <p id="clock-stopwatch-status" class="clock-stopwatch-status muted small"></p>
      <div class="actions clock-stopwatch-controls">${button('clock-toggle-stopwatch', stopwatch.startedAt !== null ? 'Pause' : stopwatch.elapsed ? 'Resume' : 'Start', '', true)}
      ${button('clock-reset-stopwatch', 'Reset')}</div>
    </section>
    <section class="clock-card clock-alarms" data-clock-panel="alarms" ${clockView === 'alarms' ? '' : 'hidden'}>
      <div class="row between clock-alarms-heading"><h2>Alarms</h2>${button('clock-add-alarm', '+ Add alarm', '', true)}</div>
      <p class="muted small">Alarms sound while Wayfarer is open or minimized.</p>
      <div id="clock-alarm-list" class="clock-alarm-grid">${clockAlarms({ alarms })}</div>
    </section>
  </div>`;
}

let alarmStopButtonTimeout;
let ringingAlarm;
function dismissRingingAlarm(token = ringingAlarm) {
  if (!ringingAlarm || token !== ringingAlarm) return;
  ringingAlarm = undefined;
  clearTimeout(alarmStopButtonTimeout);
  stopAlarmSound();
  $('#stop-alarm-sound').hidden = true;
  window.wayfarerWindow.trayAlarm(null);
}

function showStopAlarm(label) {
  const token = ringingAlarm = id();
  $('#stop-alarm-sound').hidden = false;
  window.wayfarerWindow.trayAlarm(token, label);
  clearTimeout(alarmStopButtonTimeout);
  alarmStopButtonTimeout = setTimeout(() => dismissRingingAlarm(token), 31000);
  return token;
}

function updateClockTools(now) {
  const clock = state.clock;
  if (!clock) return;
  if (!(clock.timer.endsAt !== null && clock.timer.endsAt <= now) &&
      !clock.alarms.some(alarm => alarm.enabled !== false && !alarm.rang && alarm.at <= now)) {
    if (page === 'clock-tools') paintClockTools(clock, now);
    return;
  }
  const before = structuredClone(clock);
  const alerts = collectClockAlerts(clock, now);
  if (alerts.length) {
    const history = state.notifications;
    for (const alert of alerts) recordNotification(alert.title, alert.body, now);
    if (save()) {
      const alarm = alerts.find(alert => alert.title === 'Alarm');
      if (alarm) {
        const token = showStopAlarm(alarm.body);
        playAlarmSound(alarm.sound).catch(error => {
          dismissRingingAlarm(token);
          console.warn('Could not play alarm:', error);
        });
      } else if (state.settings.timerChime !== false) playTimerBell(state.settings.notificationBell).catch(console.warn);
      for (const alert of alerts) window.wayfarerNotifications.show('clock', alert.title).catch(console.warn);
      if (page === 'clock-tools') {
        const timerFinished = alerts.some(alert => alert.title === 'Countdown complete');
        if (timerFinished) {
          const form = $('#clock-timer-form');
          form.querySelectorAll('input').forEach(input => { input.disabled = false; });
          form.querySelector('[data-action="clock-pause-timer"]').outerHTML = '<button class="primary" type="submit">Start</button>';
        }
        $('#clock-alarm-list').innerHTML = clockAlarms(clock);
        notify(alerts.at(-1).title);
      }
    } else {
      state.clock = before;
      state.notifications = history;
      updateNotificationCount();
    }
  }
  if (page !== 'clock-tools') return;
  paintClockTools(state.clock, now);
}

function paintClockTools(clock, now) {
  if (clockView === 'local') {
    $('#clock-local-time').textContent = appTimeFormatter({ second: '2-digit' }).format(now);
    $('#clock-local-date').textContent = localDateFormat.format(now);
    const date = new Date(now);
    const seconds = date.getSeconds();
    const minutes = date.getMinutes() + seconds / 60;
    $('#clock-hour-hand').style.rotate = (date.getHours() % 12 + minutes / 60) * 30 + 'deg';
    $('#clock-minute-hand').style.rotate = minutes * 6 + 'deg';
    $('#clock-second-hand').style.rotate = seconds * 6 + 'deg';
  }
  const remaining = clockTimerRemaining(clock.timer, now);
  $('#clock-countdown').textContent = clockFormat(Math.ceil(remaining / 1000));
  $('#clock-countdown-progress').value = 100 * (1 - remaining / clock.timer.duration);
  $('#clock-stopwatch-status').textContent = clock.stopwatch.startedAt !== null ? 'Running' : clock.stopwatch.elapsed ? 'Paused' : 'Ready';
  $('#clock-stopwatch').textContent = clockFormat(Math.floor(clockStopwatchElapsed(clock.stopwatch, now) / 1000));
}

if (typeof document !== 'undefined') document.addEventListener('submit', event => {
  if (event.target.id !== 'clock-timer-form') return;
  event.preventDefault();
  if (restoringBackup) return;
  const data = new FormData(event.target);
  const clock = clockState(state);
  const now = Date.now();
  if (clock.timer.endsAt !== null) return;
  const duration = (Number(data.get('minutes')) * 60 + Number(data.get('seconds'))) * 1000;
  if (!Number.isSafeInteger(duration) || duration < 1000 || duration > 59999000) {
    notify('Enter a countdown between 1 second and 999 minutes, 59 seconds.');
    return;
  }
  const remaining = duration === clock.timer.duration && clock.timer.remaining > 0 ? clock.timer.remaining : duration;
  clock.timer = { duration, remaining, endsAt: now + remaining };
  save();
  render(now);
});

function openClockAlarm(now, alarm) {
  $('#dialog').addEventListener('close', stopAlarmPreview, { once: true });
  const initial = new Date(alarm?.at > now ? alarm.at : now + 60000);
  const repeat = Boolean(alarm?.weekdays?.length);
  const [hours, minutes] = alarm?.time?.split(':').map(Number) ?? [initial.getHours(), initial.getMinutes()];
  const twelve = timeFormat12();
  const picker = (unit, label, value, max, min = 0) => `<div class="alarm-time-part">
    <button type="button" data-action="clock-step-alarm" data-id="${unit}:1" aria-label="Increase ${label.toLowerCase()}">⌃</button>
    <input type="number" name="${unit}" min="${min}" max="${max}" required aria-label="${label}" value="${String(value).padStart(2, '0')}" ${unit === 'hour' ? 'autofocus' : ''}>
    <button type="button" data-action="clock-step-alarm" data-id="${unit}:-1" aria-label="Decrease ${label.toLowerCase()}">⌄</button>
  </div>`;
  openDialog(alarm ? 'Edit alarm' : 'Add new alarm', `
    <div class="alarm-time-picker" role="group" aria-label="Alarm time">
      ${picker('hour', 'Hours', twelve ? hours % 12 || 12 : hours, twelve ? 12 : 23, twelve ? 1 : 0)}<span aria-hidden="true">:</span>
      ${picker('minute', 'Minutes', minutes, 59)}
      ${twelve ? `<select name="period" aria-label="AM or PM"><option>AM</option><option ${hours >= 12 ? 'selected' : ''}>PM</option></select>` : ''}
    </div>
    <label>Label <small class="muted">Optional</small><input name="label" maxlength="80" placeholder="Alarm" value="${escapeHtml(alarm?.label)}"></label>
    <label>Date<input name="date" type="date" min="${dateKey(now)}" max="9999-12-31" value="${dateKey(initial)}" required></label>
    <label class="toggle"><input type="checkbox" name="repeatAlarm" ${repeat ? 'checked' : ''}> Repeat alarm</label>
    <fieldset class="alarm-repeat-days" ${repeat ? '' : 'hidden'}>
      <legend>Repeat days</legend>
      ${alarmWeekdays.map(([day, label]) => `<label><input type="checkbox" name="alarmDays" value="${day}" ${(alarm?.weekdays ?? []).includes(day) ? 'checked' : ''}><span>${label}</span></label>`).join('')}
    </fieldset>
    <div class="alarm-sound-row"><label>Sound<select name="alarmSound">${Object.entries(longAlarmSounds).map(([key, label]) =>
      `<option value="${key}" ${alarm?.sound === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    <button type="button" data-action="clock-preview-sound">Preview</button></div>
    <p id="alarm-form-error" class="bad small" role="status"></p>`, 'Save', (data, submittedAt) => {
    const clock = ['hour', 'minute'].map(unit => String(Number(data.get(unit))).padStart(2, '0')).join(':');
    const time = readAppTime(clock + (twelve ? ' ' + data.get('period') : ''));
    const start = +new Date(data.get('date') + 'T00:00:00');
    const weekdays = data.has('repeatAlarm') ? data.getAll('alarmDays').map(Number) : [];
    if (data.has('repeatAlarm') && !weekdays.length) {
      $('#alarm-form-error').textContent = 'Choose at least one repeat day.';
      return false;
    }
    const at = weekdays.length ? nextAlarmOccurrence(time, weekdays, start, submittedAt) :
      +new Date(data.get('date') + 'T' + time);
    if (!Number.isFinite(at) || at <= submittedAt) {
      $('#alarm-form-error').textContent = 'Choose an alarm date and time in the future.';
      return false;
    }
    const sound = data.get('alarmSound');
    const values = { label: data.get('label').trim(), at, time, weekdays, rang: false,
      sound: Object.hasOwn(longAlarmSounds, sound) ? sound : 'morning' };
    if (alarm) Object.assign(alarm, values);
    else clockState(state).alarms.push({ id: id(), ...values });
    return true;
  }, 'alarm-editor', '', () => {
    $('#dialog').close();
    $('[data-action="clock-add-alarm"]')?.focus();
    notify('Alarm saved.');
  });
}

function handleClockAction(action, key, now) {
  if (action === 'clock-view') {
    if (page !== 'clock-tools' || !Object.hasOwn(clockViews, key) || clockView === key) return;
    clockView = key;
    document.querySelectorAll('[data-clock-panel]').forEach(panel => {
      panel.hidden = panel.dataset.clockPanel !== key;
    });
    document.querySelectorAll('[data-action="clock-view"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.id === key));
    });
    paintClockTools(state.clock, now);
    return;
  }
  const clock = clockState(state);
  const { timer, stopwatch } = clock;
  if (action === 'clock-pause-timer') {
    timer.remaining = clockTimerRemaining(timer, now);
    timer.endsAt = null;
  } else if (action === 'clock-reset-timer') {
    timer.remaining = timer.duration;
    timer.endsAt = null;
  } else if (action === 'clock-toggle-stopwatch') {
    if (stopwatch.startedAt === null) stopwatch.startedAt = now;
    else {
      stopwatch.elapsed = clockStopwatchElapsed(stopwatch, now);
      stopwatch.startedAt = null;
    }
  } else if (action === 'clock-reset-stopwatch') {
    stopwatch.elapsed = 0;
    stopwatch.startedAt = null;
  } else if (action === 'clock-add-alarm') {
    openClockAlarm(now);
    return;
  } else if (action === 'clock-edit-alarm') {
    const alarm = clock.alarms.find(item => item.id === key);
    if (alarm) openClockAlarm(now, alarm);
    return;
  } else if (action === 'clock-preview-sound') {
    const control = $('#form [data-action="clock-preview-sound"]');
    if (!control || control.disabled) return;
    control.disabled = true;
    playAlarmSound($('#form').elements.alarmSound.value, true).catch(() => {
      $('#alarm-form-error')?.replaceChildren('Could not play the preview.');
    }).finally(() => setTimeout(() => { control.disabled = false; }, 5500));
    return;
  } else if (action === 'clock-step-alarm') {
    const [unit, step] = key.split(':');
    const input = $('#form').elements[unit];
    if (!input || !['hour', 'minute'].includes(unit)) return;
    const min = Number(input.min);
    const range = Number(input.max) - min + 1;
    input.value = String(min + (Number(input.value) - min + Number(step) + range) % range).padStart(2, '0');
    return;
  } else if (action === 'clock-toggle-alarm') {
    const alarm = clock.alarms.find(item => item.id === key);
    if (!alarm || alarm.rang) return;
    if (alarm.enabled === false && alarm.at <= now && !alarm.weekdays?.length) {
      notify('This alarm’s scheduled time has passed.');
      return;
    }
    const { enabled, at } = alarm;
    alarm.enabled = enabled === false;
    if (alarm.enabled && at <= now) alarm.at = nextAlarmOccurrence(alarm.time, alarm.weekdays, now, now);
    if (!save()) Object.assign(alarm, { enabled, at });
    const toggle = document.activeElement;
    $('#clock-alarm-list').innerHTML = clockAlarms(clock);
    if (toggle?.dataset.action === 'clock-toggle-alarm') {
      $('#clock-alarm-list').querySelector('[data-id="' + CSS.escape(key) + '"]')?.focus();
    }
    return;
  } else if (action === 'clock-delete-alarm') {
    clock.alarms = clock.alarms.filter(alarm => alarm.id !== key);
    save();
    $('#clock-alarm-list').innerHTML = clockAlarms(clock);
    return;
  } else return;
  save();
  render(now);
}

if (typeof document !== 'undefined') document.addEventListener('change', event => {
  if (event.target.name !== 'repeatAlarm' || event.target.form?.closest('#dialog')?.dataset.layout !== 'alarm-editor') return;
  const form = event.target.form;
  const height = form.getBoundingClientRect().height;
  form.getAnimations().forEach(animation => animation.cancel());
  form.querySelector('.alarm-repeat-days').hidden = !event.target.checked;
  animateLayoutResize(form, height);
});

if (typeof module !== 'undefined') module.exports = { clockState, clockTimerRemaining, clockStopwatchElapsed, collectClockAlerts };
