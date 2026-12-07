import React from "react";
export function createCommands(ctx) {
  function updateNotificationCount() {
    const badge = ctx.$("#notification-count");
    const count = (ctx.state.notifications ?? []).filter(
      (entry) => !entry.read,
    ).length;
    badge.hidden = !count;
    badge.textContent = count || "";
  }
  function recordNotification(title, body = "", now = Date.now()) {
    ctx.state.notifications = [
      {
        title,
        body,
        at: now,
        read: false,
      },
      ...(ctx.state.notifications ?? []),
    ].slice(0, 200);
    ctx.updateNotificationCount();
    if (ctx.page === "notifications") ctx.mountNotificationCentre(now);
  }
  function mountNotificationCentre(now) {
    const offsets = new Map([...ctx.boardView.querySelectorAll('[data-history-scroll]')].map(panel=>[panel.dataset.historyScroll,panel.scrollTop]));
    ctx.regions.render(ctx.boardView, ctx.notificationCentre(now));
    for(const panel of ctx.boardView.querySelectorAll('[data-history-scroll]')) {
      const source=ctx.historySources.get(panel.dataset.historyScroll);
      if(!source)continue;
      const total=source.entries.length*source.rowHeight;
      const offset=Math.max(0,Math.min(offsets.get(panel.dataset.historyScroll)??0,total-300));
      ctx.renderHistoryRows(panel,offset);
      panel.scrollTop=offset;
    }
  }
  function checkTimedReminders(now) {
    const second = Math.floor(now / 1000);
    if (second === ctx.lastTimedReminderSecond) return;
    ctx.lastTimedReminderSecond = second;
    const tasks = ctx.dueTaskReminders(
      ctx.state.quests,
      now,
      ctx.state.settings.taskReminderLead ?? 10,
    );
    if (!tasks.length) return;
    const previous = ctx.state.notifications;
    for (const task of tasks) {
      task.reminderSentFor = ctx.taskReminderTime(task);
      ctx.recordNotification("Task reminder", task.title, now);
    }
    if (!ctx.save()) {
      ctx.state.notifications = previous;
      for (const task of tasks) delete task.reminderSentFor;
      ctx.updateNotificationCount();
      if (ctx.page === "notifications") ctx.render(now);
      return;
    }
    if (ctx.state.settings.timerChime !== false)
      ctx
        .playTimerBell(ctx.state.settings.notificationBell)
        .catch(console.warn);
    for (const task of tasks)
      window.wayfarerNotifications.show("task", task.title).catch(console.warn);
  }
  async function checkDailyReminder(now) {
    const {
      dailyReminder,
      reminderTime = "09:00",
      lastTaskReminderDay,
    } = ctx.state.settings;
    if (
      ctx.sendingReminder ||
      !dailyReminder ||
      !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(reminderTime ?? "")
    )
      return;
    const date = new Date(now);
    const today = ctx.dateKey(now);
    if (lastTaskReminderDay === today) return;
    const minute = date.getHours() * 60 + date.getMinutes();
    const [hours, minutes] = reminderTime.split(":").map(Number);
    if (minute < hours * 60 + minutes) return;
    const check = today + ":" + minute + ":" + reminderTime;
    if (check === ctx.lastReminderCheck) return;
    ctx.lastReminderCheck = check;
    const day = ctx.dayInfo(ctx.state, now);
    const count = ctx
      .overviewPlanTasks(day.key, ctx.todayCommitments(day.key))
      .filter((task) => !task.completed).length;
    if (!count) return;
    const progress = ctx.state;
    const scheduleVersion = ctx.reminderScheduleVersion;
    ctx.sendingReminder = true;
    try {
      if (
        (await window.wayfarerNotifications.show("plan", count)) &&
        ctx.state === progress &&
        scheduleVersion === ctx.reminderScheduleVersion
      ) {
        ctx.state.settings.lastTaskReminderDay = today;
        ctx.recordNotification(
          "Daily task reminder",
          count === 1 ? "1 unfinished task" : count + " unfinished tasks",
        );
        ctx.save();
        if (ctx.state.settings.timerChime !== false)
          ctx
            .playTimerBell(ctx.state.settings.notificationBell)
            .catch(console.warn);
      }
    } catch (error) {
      console.warn("Could not send daily task reminder:", error);
    } finally {
      ctx.sendingReminder = false;
    }
  }
  return {
    updateNotificationCount,
    recordNotification,
    mountNotificationCentre,
    checkTimedReminders,
    checkDailyReminder,
  };
}
