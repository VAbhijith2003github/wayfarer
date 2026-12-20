import { CheckboxField } from "../../components/CheckboxField";
import { SelectField } from "../../components/SelectField";
import { DateField } from "../../components/DateField";
import { default as domainCalculations } from "../../../../domain/clock";
import React from "react";
import * as Views from "../../features/clockTools";
export function installClock(ctx) {
  const {
    clockState,
    clockTimerRemaining,
    clockStopwatchElapsed,
    nextAlarmOccurrence,
    collectClockAlerts,
  } = domainCalculations;
  Object.defineProperties(ctx, {
    clockState: {
      get: () => clockState,
    },
    clockTimerRemaining: {
      get: () => clockTimerRemaining,
    },
    clockStopwatchElapsed: {
      get: () => clockStopwatchElapsed,
    },
    nextAlarmOccurrence: {
      get: () => nextAlarmOccurrence,
    },
    collectClockAlerts: {
      get: () => collectClockAlerts,
    },
    clockFormat: {
      get: () => clockFormat,
    },
    alarmWeekdays: {
      get: () => alarmWeekdays,
    },
    alarmTimeMarkup: {
      get:
        () =>
        (...args) => <Views.AlarmTimeMarkup at={args[0]} />,
    },
    clockAlarms: {
      get:
        () =>
        (...args) => <Views.ClockAlarms clock={args[0]} />,
    },
    clockViews: {
      get: () => clockViews,
    },
    clockView: {
      get: () => clockView,
      set: (value) => {
        clockView = value;
      },
    },
    alarmDateFormat: {
      get: () => alarmDateFormat,
    },
    localDateFormat: {
      get: () => localDateFormat,
    },
    clockPage: {
      get:
        () =>
        (...args) => <Views.ClockPage now={args[0]} />,
    },
    alarmStopButtonTimeout: {
      get: () => alarmStopButtonTimeout,
      set: (value) => {
        alarmStopButtonTimeout = value;
      },
    },
    ringingAlarm: {
      get: () => ringingAlarm,
      set: (value) => {
        ringingAlarm = value;
      },
    },
    dismissRingingAlarm: {
      get: () => dismissRingingAlarm,
    },
    showStopAlarm: {
      get: () => showStopAlarm,
    },
    updateClockTools: {
      get: () => updateClockTools,
    },
    paintClockTools: {
      get: () => paintClockTools,
    },
    openClockAlarm: {
      get: () => openClockAlarm,
    },
    handleClockAction: {
      get: () => handleClockAction,
    },
  });
  const clockFormat = (seconds) =>
    [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
  const alarmWeekdays = [
    [1, "Mon"],
    [2, "Tue"],
    [3, "Wed"],
    [4, "Thu"],
    [5, "Fri"],
    [6, "Sat"],
    [0, "Sun"],
  ];
  const clockViews = {
    local: "Clock",
    timer: "Timer",
    stopwatch: "Stopwatch",
    alarms: "Alarms",
  };
  let clockView = "local";
  const alarmDateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  });
  const localDateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
  });
  let alarmStopButtonTimeout;
  let ringingAlarm;
  function dismissRingingAlarm(token = ctx.ringingAlarm) {
    if (!ctx.ringingAlarm || token !== ctx.ringingAlarm) return;
    ctx.ringingAlarm = undefined;
    clearTimeout(ctx.alarmStopButtonTimeout);
    ctx.stopAlarmSound();
    ctx.$("#stop-alarm-sound").hidden = true;
    window.wayfarerWindow.trayAlarm(null);
  }
  function showStopAlarm(label) {
    const token = (ctx.ringingAlarm = ctx.id());
    ctx.$("#stop-alarm-sound").hidden = false;
    window.wayfarerWindow.trayAlarm(token, label);
    clearTimeout(ctx.alarmStopButtonTimeout);
    ctx.alarmStopButtonTimeout = ctx.lifecycle.timeout(
      () => ctx.dismissRingingAlarm(token),
      31000,
    );
    return token;
  }
  function updateClockTools(now) {
    const clock = ctx.state.clock;
    if (!clock) return;
    if (
      !(clock.timer.endsAt !== null && clock.timer.endsAt <= now) &&
      !clock.alarms.some(
        (alarm) => alarm.enabled !== false && !alarm.rang && alarm.at <= now,
      )
    ) {
      if (ctx.page === "clock-tools") ctx.paintClockTools(clock, now);
      return;
    }
    const before = structuredClone(clock);
    const alerts = ctx.collectClockAlerts(clock, now);
    if (alerts.length) {
      const history = ctx.state.notifications;
      for (const alert of alerts)
        ctx.recordNotification(alert.title, alert.body, now);
      if (ctx.save()) {
        const alarm = alerts.find((alert) => alert.title === "Alarm");
        if (alarm) {
          const token = ctx.showStopAlarm(alarm.body);
          ctx.playAlarmSound(alarm.sound).catch((error) => {
            ctx.dismissRingingAlarm(token);
            console.warn("Could not play alarm:", error);
          });
        } else if (ctx.state.settings.timerChime !== false)
          ctx
            .playTimerBell(ctx.state.settings.notificationBell)
            .catch(console.warn);
        for (const alert of alerts)
          window.wayfarerNotifications
            .show("clock", alert.title)
            .catch(console.warn);
        if (ctx.page === "clock-tools") {
          ctx.render(now);
          ctx.notify(alerts.at(-1).title);
        }
      } else {
        ctx.state.clock = before;
        ctx.state.notifications = history;
        ctx.updateNotificationCount();
      }
    }
    if (ctx.page !== "clock-tools") return;
    ctx.paintClockTools(ctx.state.clock, now);
  }
  function paintClockTools(clock, now) {
    if (ctx.clockView === "local") {
      ctx.$("#clock-local-time").textContent = ctx
        .appTimeFormatter({
          second: "2-digit",
        })
        .format(now);
      ctx.$("#clock-local-date").textContent = ctx.localDateFormat.format(now);
      const date = new Date(now);
      const seconds = date.getSeconds();
      const minutes = date.getMinutes() + seconds / 60;
      ctx.$("#clock-hour-hand").style.rotate =
        ((date.getHours() % 12) + minutes / 60) * 30 + "deg";
      ctx.$("#clock-minute-hand").style.rotate = minutes * 6 + "deg";
      ctx.$("#clock-second-hand").style.rotate = seconds * 6 + "deg";
    }
    const remaining = ctx.clockTimerRemaining(clock.timer, now);
    const form = ctx.$("#clock-timer-form");
    const minutes = form?.querySelector('[name="minutes"]');
    const seconds = form?.querySelector('[name="seconds"]');
    const draftSeconds = Number(minutes?.value) * 60 + Number(seconds?.value);
    const validDraft = minutes?.value !== "" && seconds?.value !== "" &&
      minutes?.checkValidity() && seconds?.checkValidity() &&
      Number.isSafeInteger(draftSeconds) && draftSeconds > 0 && draftSeconds <= 59999;
    const previewing = clock.timer.endsAt === null && validDraft &&
      draftSeconds * 1000 !== clock.timer.duration;
    ctx.$("#clock-countdown").textContent = ctx.clockFormat(
      previewing ? draftSeconds : Math.ceil(remaining / 1000),
    );
    ctx.$("#clock-countdown-progress").value =
      previewing ? 0 : 100 * (1 - remaining / clock.timer.duration);
    ctx.$("#clock-stopwatch-status").textContent =
      clock.stopwatch.startedAt !== null
        ? "Running"
        : clock.stopwatch.elapsed
          ? "Paused"
          : "Ready";
    ctx.$("#clock-stopwatch").textContent = ctx.clockFormat(
      Math.floor(ctx.clockStopwatchElapsed(clock.stopwatch, now) / 1000),
    );
  }
  if (typeof document !== "undefined")
    ctx.events.on("submit", (event) => {
      if (event.target.id !== "clock-timer-form") return;
      event.preventDefault();
      if (ctx.restoringBackup) return;
      const data = new FormData(event.target);
      const clock = ctx.clockState(ctx.state);
      const now = Date.now();
      if (clock.timer.endsAt !== null) return;
      const duration =
        (Number(data.get("minutes")) * 60 + Number(data.get("seconds"))) * 1000;
      if (
        !Number.isSafeInteger(duration) ||
        duration < 1000 ||
        duration > 59999000
      ) {
        ctx.notify(
          "Enter a countdown between 1 second and 999 minutes, 59 seconds.",
        );
        return;
      }
      const remaining =
        duration === clock.timer.duration && clock.timer.remaining > 0
          ? clock.timer.remaining
          : duration;
      clock.timer = {
        duration,
        remaining,
        endsAt: now + remaining,
      };
      ctx.save();
      ctx.render(now);
    });
  ctx.lifecycle.listen(ctx.boardView, "input", (event) => {
    if (event.target.closest("#clock-timer-form") && ctx.page === "clock-tools")
      ctx.paintClockTools(ctx.state.clock, Date.now());
  });
  function openClockAlarm(now, alarm) {
    ctx.$("#dialog").addEventListener("close", ctx.stopAlarmPreview, {
      once: true,
    });
    const initial = new Date(alarm?.at > now ? alarm.at : now + 60000);
    const repeat = Boolean(alarm?.weekdays?.length);
    const [hours, minutes] = alarm?.time?.split(":").map(Number) ?? [
      initial.getHours(),
      initial.getMinutes(),
    ];
    const twelve = ctx.timeFormat12();
    const picker = (unit, label, value, max, min = 0) => (
      <>
        <div className={"alarm-time-part"}>
          {"\n    "}
          <button
            type={"button"}
            data-action={"clock-step-alarm"}
            data-id={unit + ":1"}
            aria-label={"Increase " + label.toLowerCase()}
          >
            {"\u2303"}
          </button>
          {"\n    "}
          <input
            type={"text"}
            name={unit}
            inputMode={"numeric"}
            pattern={"[0-9]{1,2}"}
            maxLength={2}
            min={min}
            max={max}
            required={true}
            aria-label={label}
            defaultValue={String(value).padStart(2, "0")}
            onInput={event => {
              const input = event.currentTarget;
              if (!/^\d{0,2}$/.test(input.value)) {
                input.value = input.dataset.lastAccepted ?? String(value).padStart(2, "0");
              } else {
                input.dataset.lastAccepted = input.value;
              }
              const valid = input.value !== "" && Number(input.value) >= min && Number(input.value) <= max;
              input.setCustomValidity(input.value === "" || valid ? "" : `${label} must be between ${min} and ${max}.`);
              const error = document.getElementById("alarm-form-error");
              if (error) error.textContent = input.validationMessage;
            }}
            onBlur={event => {
              const input = event.currentTarget;
              if (input.value && input.checkValidity()) input.value = input.value.padStart(2, "0");
            }}
            {...(unit === "hour"
              ? {
                  autoFocus: true,
                }
              : {})}
          />
          {"\n    "}
          <button
            type={"button"}
            data-action={"clock-step-alarm"}
            data-id={unit + ":-1"}
            aria-label={"Decrease " + label.toLowerCase()}
          >
            {"\u2304"}
          </button>
          {"\n  "}
        </div>
      </>
    );
    ctx.openDialog(
      alarm ? "Edit alarm" : "Add new alarm",
      <>
        {"\n    "}
        <div
          className={"alarm-time-picker"}
          role={"group"}
          aria-label={"Alarm time"}
        >
          {"\n      "}
          {picker(
            "hour",
            "Hours",
            twelve ? hours % 12 || 12 : hours,
            twelve ? 12 : 23,
            twelve ? 1 : 0,
          )}
          <span aria-hidden={"true"}>{":"}</span>
          {"\n      "}
          {picker("minute", "Minutes", minutes, 59)}
          {"\n      "}
          {twelve ? (
            <>
              <SelectField name={"period"} aria-label={"AM or PM"}>
                <option>{"AM"}</option>
                <option
                  {...(hours >= 12
                    ? {
                        selected: true,
                      }
                    : {})}
                >
                  {"PM"}
                </option>
              </SelectField>
            </>
          ) : (
            ""
          )}
          {"\n    "}
        </div>
        {"\n    "}
        <label>
          {"Label "}
          <small className={"muted"}>{"Optional"}</small>
          <input
            name={"label"}
            maxLength={"80"}
            placeholder={"Alarm"}
            defaultValue={alarm?.label}
          />
        </label>
        {"\n    "}
        <label>
          {"Date"}
          <DateField
            name={"date"}
            type={"date"}
            min={ctx.dateKey(now)}
            max={"9999-12-31"}
            defaultValue={ctx.dateKey(initial)}
            required={true}
          />
        </label>
        {"\n    "}
        <label className={"toggle"}>
          <CheckboxField
            type={"checkbox"}
            name={"repeatAlarm"}
            {...(repeat
              ? {
                  defaultChecked: true,
                }
              : {})}
          />
          {" Repeat alarm"}
        </label>
        {"\n    "}
        <fieldset
          className={"alarm-repeat-days"}
          {...(repeat
            ? {}
            : {
                hidden: true,
              })}
        >
          {"\n      "}
          <legend>{"Repeat days"}</legend>
          {"\n      "}
          {ctx.alarmWeekdays.map(([day, label], rowIndex) => (
            <React.Fragment key={day}>
              {
                <>
                  <label>
                    <CheckboxField
                      type={"checkbox"}
                      name={"alarmDays"}
                      defaultValue={day}
                      {...((alarm?.weekdays ?? []).includes(day)
                        ? {
                            defaultChecked: true,
                          }
                        : {})}
                    />
                    <span>{label}</span>
                  </label>
                </>
              }
            </React.Fragment>
          ))}
          {"\n    "}
        </fieldset>
        {"\n    "}
        <div className={"alarm-sound-row"}>
          <label>
            {"Sound"}
            <SelectField name={"alarmSound"}>
              {Object.entries(ctx.longAlarmSounds).map(
                ([key, label], rowIndex) => (
                  <React.Fragment key={key}>
                    {
                      <>
                        <option
                          value={key}
                          {...(alarm?.sound === key
                            ? {
                                selected: true,
                              }
                            : {})}
                        >
                          {label}
                        </option>
                      </>
                    }
                  </React.Fragment>
                ),
              )}
            </SelectField>
          </label>
          {"\n    "}
          <button type={"button"} data-action={"clock-preview-sound"}>
            {"Preview"}
          </button>
        </div>
        {"\n    "}
        <p id={"alarm-form-error"} className={"bad small"} role={"status"} />
      </>,
      "Save",
      (data, submittedAt) => {
        const clock = ["hour", "minute"]
          .map((unit) => String(Number(data.get(unit))).padStart(2, "0"))
          .join(":");
        const time = ctx.readAppTime(
          clock + (twelve ? " " + data.get("period") : ""),
        );
        const start = +new Date(data.get("date") + "T00:00:00");
        const weekdays = data.has("repeatAlarm")
          ? data.getAll("alarmDays").map(Number)
          : [];
        if (data.has("repeatAlarm") && !weekdays.length) {
          ctx.$("#alarm-form-error").textContent =
            "Choose at least one repeat day.";
          return false;
        }
        const at = weekdays.length
          ? ctx.nextAlarmOccurrence(time, weekdays, start, submittedAt)
          : +new Date(data.get("date") + "T" + time);
        if (!Number.isFinite(at) || at <= submittedAt) {
          ctx.$("#alarm-form-error").textContent =
            "Choose an alarm date and time in the future.";
          return false;
        }
        const sound = data.get("alarmSound");
        const values = {
          label: data.get("label").trim(),
          at,
          time,
          weekdays,
          rang: false,
          sound: Object.hasOwn(ctx.longAlarmSounds, sound) ? sound : "morning",
        };
        if (alarm) Object.assign(alarm, values);
        else
          ctx.clockState(ctx.state).alarms.push({
            id: ctx.id(),
            ...values,
          });
        return true;
      },
      "alarm-editor",
      "",
      () => {
        ctx.$("#dialog").close();
        ctx.$('[data-action="clock-add-alarm"]')?.focus();
        ctx.notify("Alarm saved.");
      },
    );
  }
  function handleClockAction(action, key, now) {
    if (action === "clock-view") {
      if (
        ctx.page !== "clock-tools" ||
        !Object.hasOwn(ctx.clockViews, key) ||
        ctx.clockView === key
      )
        return;
      ctx.clockView = key;
      document.querySelectorAll("[data-clock-panel]").forEach((panel) => {
        panel.hidden = panel.dataset.clockPanel !== key;
      });
      document
        .querySelectorAll('[data-action="clock-view"]')
        .forEach((button) => {
          button.setAttribute(
            "aria-pressed",
            String(button.dataset.id === key),
          );
        });
      ctx.paintClockTools(ctx.state.clock, now);
      return;
    }
    const clock = ctx.clockState(ctx.state);
    const { timer, stopwatch } = clock;
    if (action === "clock-pause-timer") {
      timer.remaining = ctx.clockTimerRemaining(timer, now);
      timer.endsAt = null;
    } else if (action === "clock-reset-timer") {
      timer.remaining = timer.duration;
      timer.endsAt = null;
    } else if (action === "clock-toggle-stopwatch") {
      if (stopwatch.startedAt === null) stopwatch.startedAt = now;
      else {
        stopwatch.elapsed = ctx.clockStopwatchElapsed(stopwatch, now);
        stopwatch.startedAt = null;
      }
    } else if (action === "clock-reset-stopwatch") {
      stopwatch.elapsed = 0;
      stopwatch.startedAt = null;
    } else if (action === "clock-add-alarm") {
      ctx.openClockAlarm(now);
      return;
    } else if (action === "clock-edit-alarm") {
      const alarm = clock.alarms.find((item) => item.id === key);
      if (alarm) ctx.openClockAlarm(now, alarm);
      return;
    } else if (action === "clock-preview-sound") {
      const control = ctx.$('#form [data-action="clock-preview-sound"]');
      if (!control || control.disabled) return;
      control.disabled = true;
      ctx
        .playAlarmSound(ctx.$("#form").elements.alarmSound.value, true)
        .catch(() => {
          ctx
            .$("#alarm-form-error")
            ?.replaceChildren("Could not play the preview.");
        })
        .finally(() =>
          ctx.lifecycle.timeout(() => {
            control.disabled = false;
          }, 5500),
        );
      return;
    } else if (action === "clock-step-alarm") {
      const [unit, step] = key.split(":");
      const input = ctx.$("#form").elements[unit];
      if (!input || !["hour", "minute"].includes(unit)) return;
      const min = Number(input.min);
      const range = Number(input.max) - min + 1;
      input.value = String(
        min + ((Number(input.value) - min + Number(step) + range) % range),
      ).padStart(2, "0");
      input.dataset.lastAccepted = input.value;
      input.setCustomValidity("");
      const error = ctx.$("#alarm-form-error");
      if (error) error.textContent = "";
      return;
    } else if (action === "clock-toggle-alarm") {
      const alarm = clock.alarms.find((item) => item.id === key);
      if (!alarm || alarm.rang) return;
      if (
        alarm.enabled === false &&
        alarm.at <= now &&
        !alarm.weekdays?.length
      ) {
        ctx.notify("This alarm’s scheduled time has passed.");
        return;
      }
      const { enabled, at } = alarm;
      alarm.enabled = enabled === false;
      if (alarm.enabled && at <= now)
        alarm.at = ctx.nextAlarmOccurrence(
          alarm.time,
          alarm.weekdays,
          now,
          now,
        );
      if (!ctx.save())
        Object.assign(alarm, {
          enabled,
          at,
        });
      const toggle = document.activeElement;
      ctx.render(now);
      if (toggle?.dataset.action === "clock-toggle-alarm") {
        ctx
          .$("#clock-alarm-list")
          .querySelector('[data-id="' + CSS.escape(key) + '"]')
          ?.focus();
      }
      return;
    } else if (action === "clock-delete-alarm") {
      clock.alarms = clock.alarms.filter((alarm) => alarm.id !== key);
      ctx.save();
      ctx.render(now);
      return;
    } else return;
    ctx.save();
    ctx.render(now);
  }
  if (typeof document !== "undefined")
    ctx.events.on("change", (event) => {
      if (
        event.target.name !== "repeatAlarm" ||
        event.target.form?.closest("#dialog")?.dataset.layout !== "alarm-editor"
      )
        return;
      const form = event.target.form;
      const height = form.getBoundingClientRect().height;
      form.getAnimations().forEach((animation) => animation.cancel());
      form.querySelector(".alarm-repeat-days").hidden = !event.target.checked;
      ctx.animateLayoutResize(form, height);
    });
}
