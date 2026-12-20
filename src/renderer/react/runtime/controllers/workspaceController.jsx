import { SelectField } from "../../components/SelectField";
import { confirmUnsaved } from '../../components/confirmUnsaved';
import { createCommands as createFocusCommands } from "../commands/focus";
import { createCommands as createNotificationCommands } from "../commands/notifications";
import { createCommands as createTaskEditorCommands } from "../commands/taskEditor";
import React from "react";
import * as Views from "../../features/ui";
import { readAppTime } from "../../../../domain/time-entry";
export function installWorkspaceController(ctx) {
  const {
    startOverviewTimer,
    syncPopup,
    syncFocusAudio,
    updateAudioStatus,
    drawFullscreenClock,
    updateFullscreenBackgroundPicker,
    saveFullscreenBackground,
    updateClock,
  } = createFocusCommands(ctx);
  const {
    updateNotificationCount,
    recordNotification,
    mountNotificationCentre,
    checkTimedReminders,
    checkDailyReminder,
  } = createNotificationCommands(ctx);
  const {
    openDialog,
    taskReminderStatus,
    setTaskScheduleTime,
    updateTaskTimePreview,
    taskTimeFromForm,
    showTaskDetails,
    newQuest,
  } = createTaskEditorCommands(ctx);
  Object.defineProperties(ctx, {
    STORAGE: {
      get: () => STORAGE,
    },
    $: {
      get: () => $,
    },
    id: {
      get: () => id,
    },
    names: {
      get: () => names,
    },
    icons: {
      get: () => icons,
    },
    journalDay: {
      get: () => journalDay,
      set: (value) => {
        journalDay = value;
      },
    },
    chosen: {
      get: () => chosen,
      set: (value) => {
        chosen = value;
      },
    },
    dataGeneration: {
      get: () => dataGeneration,
      set: (value) => {
        dataGeneration = value;
      },
    },
    themes: {
      get: () => themes,
    },
    fullscreenThemes: {
      get: () => fullscreenThemes,
    },
    activeFullscreenTheme: {
      get: () => activeFullscreenTheme,
    },
    fullscreenBackground: {
      get: () => fullscreenBackground,
    },
    lastRenderedPage: {
      get: () => lastRenderedPage,
      set: (value) => {
        lastRenderedPage = value;
      },
    },
    fonts: {
      get: () => fonts,
    },
    activeFont: {
      get: () => activeFont,
    },
    activeTheme: {
      get: () => activeTheme,
    },
    noticeTimer: {
      get: () => noticeTimer,
      set: (value) => {
        noticeTimer = value;
      },
    },
    scheduleUndo: {
      get: () => scheduleUndo,
      set: (value) => {
        scheduleUndo = value;
      },
    },
    restoringBackup: {
      get: () => restoringBackup,
      set: (value) => {
        restoringBackup = value;
      },
    },
    lastHabitCalendarDay: {
      get: () => lastHabitCalendarDay,
      set: (value) => {
        lastHabitCalendarDay = value;
      },
    },
    submitDialog: {
      get: () => submitDialog,
      set: (value) => {
        submitDialog = value;
      },
    },
    afterDialogSave: {
      get: () => afterDialogSave,
      set: (value) => {
        afterDialogSave = value;
      },
    },
    taskSaveNotice: {
      get: () => taskSaveNotice,
      set: (value) => {
        taskSaveNotice = value;
      },
    },
    notify: {
      get: () => notify,
    },
    progressPath: {
      get: () => progressPath,
      set: (value) => {
        progressPath = value;
      },
    },
    manualPopup: {
      get: () => manualPopup,
      set: (value) => {
        manualPopup = value;
      },
    },
    popupVisible: {
      get: () => popupVisible,
      set: (value) => {
        popupVisible = value;
      },
    },
    soundExpanded: {
      get: () => soundExpanded,
      set: (value) => {
        soundExpanded = value;
      },
    },
    pendingBreak: {
      get: () => pendingBreak,
      set: (value) => {
        pendingBreak = value;
      },
    },
    breakOffer: {
      get: () => breakOffer,
    },
    startOverviewTimer: {
      get: () => startOverviewTimer,
    },
    syncPopup: {
      get: () => syncPopup,
    },
    updateRankPanel: {
      get: () => updateRankPanel,
    },
    tierPanel: {
      get:
        () =>
        (...args) => <Views.TierPanel />,
    },
    mutedFocusTimer: {
      get: () => mutedFocusTimer,
      set: (value) => {
        mutedFocusTimer = value;
      },
    },
    isFocusSoundMuted: {
      get: () => isFocusSoundMuted,
    },
    syncFocusAudio: {
      get: () => syncFocusAudio,
    },
    updateAudioStatus: {
      get: () => updateAudioStatus,
    },
    focusAudioControls: {
      get:
        () =>
        (...args) => <Views.FocusAudioControls />,
    },
    save: {
      get: () => save,
    },
    escapeHtml: {
      get: () => escapeHtml,
    },
    byId: {
      get: () => byId,
    },
    minutes: {
      get: () => minutes,
    },
    safeMinutes: {
      get: () => safeMinutes,
    },
    dayLabel: {
      get: () => dayLabel,
    },
    timeFormat12: {
      get: () => timeFormat12,
    },
    appTimeFormatter: {
      get: () => appTimeFormatter,
    },
    appMinuteLabel: {
      get: () => appMinuteLabel,
    },
    appTimeInput: {
      get:
        () =>
        (...args) => (
          <Views.AppTimeInput
            name={args[0]}
            value={args[1]}
            attributes={args[2]}
          />
        ),
    },
    readAppTime: {
      get: () => readAppTime,
    },
    dueLabel: {
      get: () => dueLabel,
    },
    button: {
      get: () => button,
    },
    heading: {
      get: () => heading,
    },
    questRow: {
      get:
        () =>
        (...args) => (
          <Views.TaskRow
            quest={args[0]}
            today={args[1]}
            now={args[2]}
            onBoard={args[3]}
            showRecurring={args[4]}
            compact={args[5]}
          />
        ),
    },
    questList: {
      get:
        () =>
        (...args) => (
          <Views.QuestList
            tasks={args[0]}
            today={args[1]}
            now={args[2]}
            empty={args[3]}
            showRecurring={args[4]}
            compact={args[5]}
          />
        ),
    },
    timerCard: {
      get:
        () =>
        (...args) => <Views.FocusTimerCard next={args[0]} />,
    },
    dayStats: {
      get: () => dayStats,
    },
    personalPerformance: {
      get:
        () =>
        (...args) => <Views.PersonalPerformance now={args[0]} />,
    },
    dashboardProjects: {
      get:
        () =>
        (...args) => <Views.DashboardProjects today={args[0]} now={args[1]} />,
    },
    todayCommitments: {
      get: () => todayCommitments,
    },
    overviewPlanTasks: {
      get: () => overviewPlanTasks,
    },
    camp: {
      get:
        () =>
        (...args) => (
          <Views.OverviewPage day={args[0]} today={args[1]} now={args[2]} />
        ),
    },
    journal: {
      get:
        () =>
        (...args) => <Views.JournalPage />,
    },
    historyRowHeight: {
      get: () => historyRowHeight,
    },
    historyBatchSize: {
      get: () => historyBatchSize,
    },
    historyWindowSize: {
      get: () => historyWindowSize,
    },
    historySources: {
      get: () => historySources,
    },
    historySection: {
      get:
        () =>
        (...args) => (
          <Views.HistorySection
            historyKey={args[0]}
            title={args[1]}
            entries={args[2]}
            renderEntry={args[3]}
            empty={args[4]}
            rowHeight={args[5]}
          />
        ),
    },
    renderHistoryRows: {
      get: () => renderHistoryRows,
    },
    history: {
      get:
        () =>
        (...args) => <Views.History />,
    },
    settings: {
      get:
        () =>
        (...args) => <Views.SettingsPage />,
    },
    drawFullscreenClock: {
      get: () => drawFullscreenClock,
    },
    updateFullscreenBackgroundPicker: {
      get: () => updateFullscreenBackgroundPicker,
    },
    saveFullscreenBackground: {
      get: () => saveFullscreenBackground,
    },
    updateClock: {
      get: () => updateClock,
    },
    activeViewAnimation: {
      get: () => activeViewAnimation,
      set: (value) => {
        activeViewAnimation = value;
      },
    },
    transitionView: {
      get: () => transitionView,
    },
    render: {
      get: () => render,
    },
    openDialog: {
      get: () => openDialog,
    },
    taskDialog: {
      get: () => taskDialog,
    },
    isTaskBackdrop: {
      get: () => isTaskBackdrop,
    },
    startedOnTaskBackdrop: {
      get: () => startedOnTaskBackdrop,
      set: (value) => {
        startedOnTaskBackdrop = value;
      },
    },
    taskLayout: {
      get:
        () =>
        (...args) => <Views.TaskLayout content={args[0]} planning={args[1]} />,
    },
    taskReminderStatus: {
      get: () => taskReminderStatus,
    },
    setTaskScheduleTime: {
      get: () => setTaskScheduleTime,
    },
    taskScheduleFields: {
      get:
        () =>
        (...args) => <Views.TaskScheduleFields task={args[0]} />,
    },
    updateTaskTimePreview: {
      get: () => updateTaskTimePreview,
    },
    taskTimeFromForm: {
      get: () => taskTimeFromForm,
    },
    showTaskDetails: {
      get: () => showTaskDetails,
    },
    taskTextFields: {
      get:
        () =>
        (...args) => <Views.TaskTextFields task={args[0]} />,
    },
    taskFocusField: {
      get:
        () =>
        (...args) => <Views.TaskFocusField target={args[0]} />,
    },
    taskDateField: {
      get:
        () =>
        (...args) => <Views.TaskDateField date={args[0]} />,
    },
    swipeViews: {
      get: () => swipeViews,
    },
    animateLayoutResize: {
      get: () => animateLayoutResize,
    },
    newQuest: {
      get: () => newQuest,
    },
    updateNotificationCount: {
      get: () => updateNotificationCount,
    },
    recordNotification: {
      get: () => recordNotification,
    },
    mountNotificationCentre: {
      get: () => mountNotificationCentre,
    },
    notificationCentre: {
      get:
        () =>
        (...args) => <Views.NotificationsPage now={args[0]} />,
    },
    lastTimedReminderSecond: {
      get: () => lastTimedReminderSecond,
      set: (value) => {
        lastTimedReminderSecond = value;
      },
    },
    checkTimedReminders: {
      get: () => checkTimedReminders,
    },
    lastReminderCheck: {
      get: () => lastReminderCheck,
      set: (value) => {
        lastReminderCheck = value;
      },
    },
    sendingReminder: {
      get: () => sendingReminder,
      set: (value) => {
        sendingReminder = value;
      },
    },
    reminderScheduleVersion: {
      get: () => reminderScheduleVersion,
      set: (value) => {
        reminderScheduleVersion = value;
      },
    },
    checkDailyReminder: {
      get: () => checkDailyReminder,
    },
    refresh: {
      get: () => refresh,
    },
    windowControls: {
      get: () => windowControls,
    },
  });
  const STORAGE = "wayfarer-v1";
  const $ = (selector) => document.querySelector(selector);
  const id = () => crypto.randomUUID();
  const names = {
    camp: "Overview",
    quests: "Tasks",
    journal: "Journal",
    habits: "Habit tracker",
    history: "Reports",
    notifications: "Notifications",
    "clock-tools": "Clock",
    settings: "Settings",
  };
  const icons = {
    Body: "✦",
    Mind: "◈",
    Craft: "⚒",
    Spirit: "☾",
    Bonds: "∞",
    Home: "⌂",
  };
  ctx.state = ctx.initialState();
  ctx.page = "camp";
  let journalDay = ctx.dateKey(Date.now());
  let chosen = null;
  let dataGeneration = 0;
  const themes = {
    porcelain: "Porcelain Blue",
    slate: "Slate & Ember",
    "plum-smoke": "Plum Smoke",
    "editor-dark": "Editor Dark",
    "studio-black": "Studio Black",
  };
  const fullscreenThemes = {
    workspace: "Plain",
    background: "Custom Background",
    dial: "Analog Dial",
    flip: "Flip Clock",
  };
  const activeFullscreenTheme = () =>
    Object.hasOwn(ctx.fullscreenThemes, ctx.state.settings.fullscreenTheme)
      ? ctx.state.settings.fullscreenTheme
      : "workspace";
  const fullscreenBackground = () => {
    const image = ctx.state.settings.fullscreenBackground;
    return typeof image === "string" &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)
      ? image
      : "";
  };
  let lastRenderedPage = null;
  const fonts = {
    montserrat: ["Montserrat", "Structured"],
    poppins: ["Poppins", "Rounded"],
    inter: ["Inter", "Crisp"],
    "dm-sans": ["DM Sans", "Soft and minimal"],
    manrope: ["Manrope"],
    "source-sans-3": ["Source Sans 3"],
    "plus-jakarta-sans": ["Plus Jakarta Sans"],
    "instrument-sans": ["Instrument Sans"],
    "atkinson-next": ["Atkinson Hyperlegible Next"],
  };
  const activeFont = () =>
    Object.hasOwn(ctx.fonts, ctx.state.settings.font)
      ? ctx.state.settings.font
      : "montserrat";
  const activeTheme = () =>
    Object.hasOwn(ctx.themes, ctx.state.settings.theme)
      ? ctx.state.settings.theme
      : "porcelain";
  let noticeTimer;
  let scheduleUndo = null;
  let restoringBackup = false;
  let lastHabitCalendarDay = ctx.dateKey(Date.now());
  let submitDialog;
  let afterDialogSave;
  let taskSaveNotice;
  function notify(message) {
    ctx.regions.text(ctx.$("#notice"), message);
    clearTimeout(ctx.noticeTimer);
    ctx.noticeTimer = ctx.lifecycle.timeout(() => {
      ctx.regions.text(ctx.$("#notice"), "");
    }, 5000);
  }
  let progressPath = "";
  try {
    const result = window.wayfarerProgress.load();
    ctx.progressPath = result.path;
    if (result.error) throw new Error(result.error);
    if (result.state) {
      ctx.state = result.state;
      if (result.recovered) ctx.notify("Wayfarer opened the backup save.");
    } else {
      const saved = localStorage.getItem(ctx.STORAGE);
      if (saved) {
        ctx.state = JSON.parse(saved);
        if (!window.wayfarerProgress.save(ctx.state))
          throw new Error("Could not migrate saved progress.");
        ctx.notify("Your previous Wayfarer progress was carried forward.");
      }
      ctx.onboardingRequired = !saved && localStorage.getItem("wayfarer:onboarding:v1") !== "done";
    }
    if (new URLSearchParams(location.search).get("onboarding-preview") === "1") ctx.onboardingRequired = true;
    ctx.enableProductivity(ctx.state);
  } catch {
    ctx.notify(
      "Your saved workspace could not be opened. The save files were left intact.",
    );
    ctx.$("#view").textContent =
      "Could not open your progress. Check your save at " + ctx.progressPath;
    document.querySelectorAll("button").forEach((button) => {
      button.disabled = true;
    });
    throw new Error("Saved workspace could not be opened");
  }
  let manualPopup = false;
  let popupVisible = false;
  let soundExpanded = false;
  let pendingBreak;
  const breakOffer = () =>
    !ctx.state.timer && ctx.pendingBreak?.workspace === ctx.state
      ? ctx.pendingBreak
      : null;
  function updateRankPanel() {
    const xp = ctx.xpTotal(ctx.state),
      tier = ctx.tierOf(xp);
    ctx.regions.render(
      ctx.$("#sidebar-progress"),
      <>
        <span className={"eyebrow"}>
          {"Tier "}
          {tier.index + 1}
          {" of "}
          {ctx.productivityTiers.length}
        </span>
        <strong>{tier.name}</strong>
        <small>
          {xp.toLocaleString()}
          {" XP"}
        </small>
      </>,
    );
  }
  let mutedFocusTimer = null;
  const isFocusSoundMuted = () =>
    ctx.mutedFocusTimer !== null &&
    ctx.state.timer?.created === ctx.mutedFocusTimer;
  function save() {
    if (ctx.restoringBackup) return false;
    if (window.wayfarerCloudAccount) {
      try {
        ctx.captureWorkspaceSync(ctx.state, ctx.id);
      } catch (error) {
        if (ctx.state.cloudWorkspaceSync)
          ctx.state.cloudWorkspaceSync.error = error.message;
      }
    }
    ctx.enableProductivity(ctx.state);
    ctx.updateRankPanel();
    ctx.syncFocusAudio();
    ctx.updateAudioStatus();
    ctx.syncPopup();
    const saved = window.wayfarerProgress.save(ctx.state);
    if (!saved) {
      ctx.notify(
        "Wayfarer could not save your latest changes. Check the Progress folder and available storage.",
      );
    }
    if (saved) window.dispatchEvent(new Event("wayfarer-state-saved"));
    return saved;
  }
  const escapeHtml = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const byId = (items, key) => items.find((item) => item.id === key);
  const minutes = (ms) =>
    ms < ctx.MINUTE && ms > 0 ? "<1 min" : Math.floor(ms / ctx.MINUTE) + " min";
  const safeMinutes = (ms) => ctx.minutes(ms);
  const dayLabel = (date) =>
    new Date(date + "T12:00:00").toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  const timeFormat12 = () => ctx.state.settings.timeFormat === "12";
  function appTimeFormatter(options = {}) {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      ...options,
      hourCycle: ctx.timeFormat12() ? "h12" : "h23",
    });
  }
  function appMinuteLabel(minutes) {
    const hour = Math.floor(minutes / 60);
    const minute = String(minutes % 60).padStart(2, "0");
    return ctx.timeFormat12()
      ? (hour % 12 || 12) +
          ":" +
          minute +
          (hour < 12 || hour === 24 ? " AM" : " PM")
      : String(hour).padStart(2, "0") + ":" + minute;
  }
  const dueLabel = (time) =>
    ctx
      .appTimeFormatter({
        weekday: "short",
      })
      .format(time);
  const button = (action, label, key = "", primary = false) => (
    <>
      <button
        type={"button"}
        data-action={action}
        data-id={key}
        {...(primary
          ? {
              className: "primary",
            }
          : {})}
      >
        {label}
      </button>
    </>
  );
  const heading = (tag, title, text) => (
    <>
      <div className={"page-title"}>
        <span className={"eyebrow"}>{tag}</span>
        <h1>{title}</h1>
        <p className={"muted"}>{text}</p>
      </div>
    </>
  );
  function dayStats(key) {
    const startTime = +new Date(key + "T00:00:00");
    const end = new Date(startTime);
    end.setDate(end.getDate() + 1);
    const focused = ctx.state.sessions.reduce(
      (sum, session) =>
        session.mode !== "focus"
          ? sum
          : sum +
            Math.max(
              0,
              Math.min(+end, session.start + session.duration) -
                Math.max(startTime, session.start),
            ),
      0,
    );
    const completed = ctx.state.quests.filter(
      (quest) =>
        !quest.deletedAt &&
        quest.completed &&
        ctx.dateKey(quest.completed) === key,
    );
    return {
      focused,
      completed,
    };
  }
  function todayCommitments(date) {
    return (ctx.state.days[date]?.quests ?? [])
      .map((key) => ctx.byId(ctx.state.quests, key))
      .filter((task) => task && !task.archivedAt && !task.deletedAt);
  }
  function overviewPlanTasks(date, committedTasks) {
    const committed = new Set(committedTasks.map((task) => task.id));
    const scheduled = ctx.state.quests.filter(
      (task) =>
        task.recurrenceId &&
        task.plannedDate === date &&
        !committed.has(task.id) &&
        !task.deletedAt &&
        !task.archivedAt &&
        !task.recurrenceHidden,
    );
    return [...committedTasks, ...scheduled];
  }
  const historyRowHeight = 60;
  const historyBatchSize = 5;
  const historyWindowSize = 20;
  const historySources = new Map();
  const historyWindows = new WeakMap();
  function renderHistoryRows(panel, scrollTop = panel.scrollTop) {
    const source = ctx.historySources.get(
      panel.dataset.historyScroll,
    );
    if (!source || !panel.isConnected) return;
    const { entries, renderEntry, rowHeight } = source;
    const first = Math.min(
      Math.max(0, entries.length - ctx.historyWindowSize),
      Math.max(
        0,
        Math.floor(scrollTop / (rowHeight * ctx.historyBatchSize)) *
          ctx.historyBatchSize -
          ctx.historyBatchSize,
      ),
    );
    const rendered = historyWindows.get(panel);
    // Parent renders remove the nested portal while reusing this scroll panel.
    // A matching offset alone does not mean its rows or data are still current.
    if (rendered?.source === source && rendered.first === first &&
        panel.querySelector("[data-history-rows]")?.childElementCount) return;
    historyWindows.set(panel, { source, first });
    const end = Math.min(entries.length, first + ctx.historyWindowSize);
    panel.dataset.firstRow = first;
    panel.querySelector("[data-history-before]").style.height =
      first * rowHeight + "px";
    panel.querySelector("[data-history-after]").style.height =
      (entries.length - end) * rowHeight + "px";
    ctx.regions.render(
      panel.querySelector("[data-history-rows]"),
      entries.slice(first, end).map((entry, index) => (
        <React.Fragment key={entry?.id ?? entry?.key ?? index}>
          {
            <>
              {"\n    "}
              <div
                className={"quest row between history-entry"}
                role={"listitem"}
                aria-posinset={first + index + 1}
                aria-setsize={entries.length}
              >
                {renderEntry(entry)}
              </div>
            </>
          }
        </React.Fragment>
      )),
    );
  }
  ctx.lifecycle.listen(
    ctx.boardView,
    "scroll",
    (event) => {
      if (event.target.matches?.("[data-history-scroll]"))
        ctx.renderHistoryRows(event.target);
    },
    {
      capture: true,
      passive: true,
    },
  );
  let activeViewAnimation;
  async function transitionView(update) {
    ctx.activeViewAnimation?.cancel();
    if (ctx.reduceMotion.matches) {
      update();
      return;
    }
    const leaving = ctx.boardView.animate(
      [
        {
          opacity: 1,
        },
        {
          opacity: 0.78,
        },
      ],
      {
        duration: 45,
        easing: "ease-out",
        fill: "forwards",
      },
    );
    ctx.activeViewAnimation = leaving;
    try {
      await leaving.finished;
    } catch {
      return;
    }
    leaving.cancel();
    update();
    ctx.activeViewAnimation = ctx.boardView.animate(
      [
        {
          opacity: 0.78,
          transform: "translateY(3px)",
        },
        {
          opacity: 1,
          transform: "none",
        },
      ],
      {
        duration: 140,
        easing: "ease-out",
      },
    );
  }
  function render(now = Date.now()) {
    ctx.enableProductivity(ctx.state);
    ctx.updateRankPanel();
    ctx.$("#view").dataset.page = ctx.page;
    document.documentElement.dataset.theme = ctx.activeTheme();
    document.documentElement.dataset.font = ctx.activeFont();
    const day = ctx.dayInfo(ctx.state, now);
    const todayIds = ctx.state.days[day.key]?.quests ?? [];
    const today = ctx.todayCommitments(day.key);
    ctx.regions.render(
      ctx.$("#location"),
      <>
        <span className={"location-parent"}>{"Workspace"}</span>
        <span className={"location-divider"}>{"/"}</span>
        <span className={"location-current"}>{ctx.names[ctx.page]}</span>
      </>,
    );
    if (ctx.lastRenderedPage !== ctx.page) {
      window.scrollTo(0, 0);
      ctx.lastRenderedPage = ctx.page;
    }
    document.querySelectorAll("[data-page]").forEach((item) => {
      item.classList.toggle("active", item.dataset.page === ctx.page);
      if (item.dataset.page === ctx.page)
        item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    if (ctx.page === "camp")
      ctx.regions.render(ctx.$("#view"), ctx.camp(day, today, now));
    if (ctx.page === "quests") {
      const previousDate = ctx.$("#planner-date")?.value;
      const offset =
        previousDate === (ctx.plannerDate ?? ctx.dateKey(now))
          ? ctx.$(".planner-scroll")?.scrollLeft
          : undefined;
      ctx.regions.render(ctx.$("#view"), ctx.questBoard(todayIds, day, now));
      ctx.mountPlanner(offset);
    }
    if (ctx.page === "journal") {
      ctx.regions.render(ctx.$("#view"), ctx.journal());
      const title = ctx.$("#journal-page-title");
      title.style.height = "auto";
      title.style.height = title.scrollHeight + "px";
    }
    if (ctx.page === "habits")
      ctx.regions.render(ctx.$("#view"), ctx.habitTracker());
    if (ctx.page === "history") {
      const offsets = new Map(
        [...ctx.boardView.querySelectorAll("[data-history-scroll]")].map(
          (panel) => [panel.dataset.historyScroll, panel.scrollTop],
        ),
      );
      ctx.regions.render(
        ctx.$("#view"),
        <>
          <div className={"reports-layout"}>
            {"\n    "}
            <section className={"reports-focus"} aria-label={"Focus analytics"}>
              {ctx.chronicle()}
            </section>
            {"\n    "}
            <section
              className={"reports-group"}
              aria-labelledby={"report-insights-title"}
            >
              {"\n      "}
              <h2 id={"report-insights-title"}>{"Performance insights"}</h2>
              {ctx.dashboardInsights(now, "reports")}
              {"\n    "}
            </section>
            {"\n    "}
            <section
              className={"reports-group"}
              aria-labelledby={"report-history-title"}
            >
              {"\n      "}
              <h2 id={"report-history-title"}>{"Activity history"}</h2>
              <div className={"report-histories"}>{ctx.history()}</div>
              {"\n    "}
            </section>
            {"\n  "}
          </div>
        </>,
      );
      ctx.boardView
        .querySelectorAll("[data-history-scroll]")
        .forEach((panel) => {
          const offset = offsets.get(panel.dataset.historyScroll) ?? 0;
          const total =
            ctx.historySources.get(panel.dataset.historyScroll).entries.length *
            ctx.historyRowHeight;
          const top = Math.max(
            0,
            Math.min(
              offset,
              total - ctx.historyRowHeight * ctx.historyBatchSize,
            ),
          );
          ctx.renderHistoryRows(panel, top);
          panel.scrollTop = top;
        });
    } else ctx.historySources.clear();
    ctx.mountReportChart();
    if (ctx.page === "settings")
      ctx.regions.render(ctx.$("#view"), ctx.settings());
    if (ctx.page === "notifications") ctx.mountNotificationCentre(now);
    if (ctx.page === "clock-tools") {
      ctx.regions.render(ctx.$("#view"), ctx.clockPage(now));
      ctx.paintClockTools(ctx.state.clock, now);
    }
    ctx.updateNotificationCount();
    ctx.updateClock(now);
    ctx.updateAudioStatus();
    window.dispatchEvent(new Event("wayfarer-state-saved"));
  }
  const taskDialog = ctx.$("#dialog");
  const isTaskBackdrop = (event) => {
    if (
      ctx.taskDialog.dataset.layout !== "new-task" ||
      event.target !== ctx.taskDialog
    )
      return false;
    const { left, right, top, bottom } = ctx.taskDialog.getBoundingClientRect();
    return (
      event.clientX < left ||
      event.clientX > right ||
      event.clientY < top ||
      event.clientY > bottom
    );
  };
  let startedOnTaskBackdrop = false;
  ctx.lifecycle.listen(ctx.taskDialog, "pointerdown", (event) => {
    ctx.startedOnTaskBackdrop = ctx.isTaskBackdrop(event);
  });
  ctx.lifecycle.listen(ctx.taskDialog, "click", (event) => {
    if (ctx.startedOnTaskBackdrop && ctx.isTaskBackdrop(event))
      ctx.taskDialog.close();
    ctx.startedOnTaskBackdrop = false;
  });
  ctx.events.on("input", ctx.updateTaskTimePreview);
  ctx.events.on("change", ctx.updateTaskTimePreview);
  function swipeViews(viewport, direction) {
    if (!viewport || ctx.reduceMotion.matches) return;
    const incoming = viewport.firstElementChild;
    if (!incoming) return;
    // React may reuse the same body across views. Animate it in place; moving
    // or removing an "outgoing" DOM node would remove React's current content.
    incoming.getAnimations().forEach((animation) => animation.cancel());
    const timing = {
      duration: 320,
      easing: "cubic-bezier(.25,.7,.25,1)",
    };
    incoming.animate(
      [
        {
          transform: `translateX(${direction * 24}px)`,
          opacity: 0,
        },
        {
          transform: "translateX(0)",
          opacity: 1,
        },
      ],
      timing,
    ).finished.catch(() => {});
  }
  function animateLayoutResize(element, from) {
    if (!element || !from || ctx.reduceMotion.matches) return;
    const to = element.getBoundingClientRect().height;
    if (Math.abs(to - from) < 2) return;
    element.animate(
      [
        {
          height: from + "px",
          overflow: "clip",
        },
        {
          height: to + "px",
          overflow: "clip",
        },
      ],
      {
        duration: 180,
        easing: "cubic-bezier(.2,.7,.3,1)",
      },
    );
  }
  let lastTimedReminderSecond;
  let lastReminderCheck;
  let sendingReminder = false;
  let reminderScheduleVersion = 0;
  function refresh(now = Date.now()) {
    if (ctx.restoringBackup) return;
    const previousTier = ctx.tierOf(ctx.xpTotal(ctx.state)).index;
    const previousTimer = ctx.state.timer?.mode;
    const reconciled = ctx.recurrence.reconcileElapsed(ctx.state, now);
    const repeated = ctx.recurrence.generate(ctx.state, now);
    const committedRepeats = ctx.recurrence.commitScheduled(ctx.state, now);
    const habitDateRolled = ctx.lastHabitCalendarDay !== ctx.dateKey(now);
    ctx.lastHabitCalendarDay = ctx.dateKey(now);
    if (
      ctx.tick(ctx.state, now) ||
      repeated ||
      committedRepeats ||
      habitDateRolled ||
      reconciled
    ) {
      if (previousTimer === "focus" && !ctx.state.timer)
        ctx.pendingBreak = {
          workspace: ctx.state,
          created: now,
          completed: true,
        };
      ctx.save();
      if (ctx.page !== "journal" && ctx.page !== "settings") ctx.render(now);
      if (previousTimer && !ctx.state.timer) {
        ctx.recordNotification(
          previousTimer === "focus"
            ? "Focus session complete"
            : "Break complete",
        );
        ctx.save();
        if (ctx.state.settings.timerChime !== false)
          ctx
            .playTimerBell(ctx.state.settings.notificationBell)
            .catch(console.warn);
        if (ctx.state.settings.timerAlerts !== false)
          window.wayfarerNotifications.show(previousTimer).catch(console.warn);
      }
      const currentTier = ctx.tierOf(ctx.xpTotal(ctx.state));
      if (currentTier.index !== previousTier)
        ctx.notify(
          (currentTier.index > previousTier
            ? "Promoted to "
            : "Tier updated: ") + currentTier.name,
        );
      else if (previousTimer && !ctx.state.timer)
        ctx.notify(
          previousTimer === "focus"
            ? "Focus interval logged. Take a break or begin another interval."
            : "Break complete.",
        );
    }
    ctx.checkDailyReminder(now);
    if (ctx.migratePlannerMentions()) ctx.save();
    ctx.checkTimedReminders(now);
    if (
      ctx.page === "quests" &&
      ctx.state.settings.timelineMode === "day" &&
      ctx.chosenQuestView() === "timeline"
    )
      ctx.updatePlannerNow(now);
    ctx.updateClockTools(now);
    ctx.updateClock(now);
    ctx.updateAudioStatus();
  }
  ctx.events.on("click", async (event) => {
    if (ctx.restoringBackup) return;
    const control = event.target.closest("button");
    if (!control) return;
    const now = Date.now();
    ctx.refresh(now);
    if (control.dataset.page) {
      const next = control.dataset.page;
      if (next !== ctx.page && ctx.hasUnsavedChanges() && !(await ctx.guardUnsavedChanges())) return;
      if (next === ctx.page) {
        ctx.activeViewAnimation?.cancel();
        return;
      }
      ctx.transitionView(() => {
        ctx.page = next;
        if (ctx.page === "journal") {
          ctx.journalDay = ctx.dateKey(Date.now());
          ctx.journalMonth = null;
        }
        ctx.render();
      });
      return;
    }
    const action = control.dataset.action;
    const key = control.dataset.id;
    if (action === "planner-commit-details") {
      const quest = ctx.byId(ctx.state.quests, key);
      if (!quest || quest.completed) return;
      if (ctx.applyQuestStatus(quest, "today", now) && ctx.save()) {
        ctx.render(now);
        ctx.showTaskDetails(
          quest,
          ctx.questStatusBadge(
            quest,
            ctx.state.days[ctx.dayInfo(ctx.state, now).key]?.quests ?? [],
          ),
        );
      }
      return;
    }
    if (action?.startsWith("planner-"))
      return ctx.plannerAction(action, key, now);
    if (action?.startsWith("clock-"))
      return ctx.handleClockAction(action, key, now);
    const quest = ctx.byId(ctx.state.quests, key);
    if (action === "toggle-focus-sound") {
      ctx.soundExpanded = !ctx.soundExpanded;
      control.setAttribute("aria-expanded", String(ctx.soundExpanded));
      ctx.$("#timer-sound-panel").inert = !ctx.soundExpanded;
      return;
    }
    if (action === "fullscreen-background-clear") {
      const previous = ctx.state.settings.fullscreenBackground;
      delete ctx.state.settings.fullscreenBackground;
      if (ctx.save()) ctx.updateFullscreenBackgroundPicker();
      else ctx.state.settings.fullscreenBackground = previous;
      return;
    }
    if (action === "fullscreen-close") {
      if (document.fullscreenElement === ctx.$("#focus-fullscreen"))
        document.exitFullscreen();
      return;
    }
    if (action === "fullscreen-sound" || action === "play-focus-sound") {
      ctx.mutedFocusTimer =
        action === "fullscreen-sound" &&
        (ctx.focusAudio.isPlaying || ctx.focusAudio.pending)
          ? (ctx.state.timer?.created ?? null)
          : null;
      ctx.syncFocusAudio();
      ctx.updateAudioStatus();
      return;
    }
    if (action === "focus-pledge") return ctx.editFocusPledge(now);
    if (action === "fullscreen-focus") {
      const mode = ctx.activeFullscreenTheme();
      const panel = ctx.$("#focus-fullscreen");
      panel.dataset.modeTheme = mode;
      const image = ctx.$("#fullscreen-background");
      const background =
        mode === "background" ? ctx.fullscreenBackground() : "";
      image.hidden = !background;
      if (background) image.src = background;
      else image.removeAttribute("src");
      const timer = ctx.state.timer;
      const remaining = timer
        ? timer.remaining - ctx.elapsed(timer, now)
        : ctx.state.settings.focus * ctx.MINUTE;
      ctx.drawFullscreenClock(
        ctx.$("#clock").textContent,
        remaining,
        timer?.duration ?? remaining,
      );
      ctx.updateAudioStatus();
      ctx
        .$("#focus-fullscreen")
        .requestFullscreen()
        .then(() =>
          ctx.$("#fullscreen-close").focus({
            preventScroll: true,
          }),
        )
        .catch(() => ctx.notify("Full-screen timer could not open."));
      return;
    }
    if (action === "mark-notifications-read") {
      for (const entry of ctx.state.notifications ?? []) entry.read = true;
      ctx.save();
      ctx.render(now);
      return;
    }
    if (action === "preview-notification-bell") {
      ctx
        .playTimerBell(control.form.elements.notificationBell.value)
        .catch(() => ctx.notify("Could not play the preview."));
      return;
    }
    if (action === "stop-alarm-sound") {
      ctx.dismissRingingAlarm();
      return;
    }
    if (action === "open-popout") {
      if (ctx.popupVisible) window.wayfarerTimer.dismiss();
      else ctx.syncPopup(true);
      return;
    }
    if (action === "new") return ctx.newQuest(key || "today");
    if (action === "project-task" && ctx.byId(ctx.state.projects, key))
      return ctx.newQuest("backlog", "", key);
    if (action === "project-pin") {
      const project = ctx.byId(ctx.state.projects, key);
      if (!project) return;
      project.pinned = !project.pinned;
      ctx.save();
      ctx.render(now);
      return;
    }
    if (action === "project-edit") {
      const project = ctx.byId(ctx.state.projects, key);
      return ctx.openDialog(
        project ? "Rename project" : "Add project",
        <>
          <label>
            {"Project name"}
            <input
              name={"name"}
              maxLength={"80"}
              defaultValue={project?.name}
              required={true}
              autoFocus={true}
            />
          </label>
        </>,
        project ? "Save project" : "Add project",
        (data) => {
          const name = data.get("name").trim();
          if (
            !name ||
            ctx.state.projects.some(
              (item) =>
                item !== project &&
                item.name.toLowerCase() === name.toLowerCase(),
            )
          ) {
            ctx.notify("Enter a unique project name.");
            return false;
          }
          if (project) project.name = name;
          else
            ctx.state.projects.push({
              id: ctx.id(),
              name,
            });
          return true;
        },
      );
    }
    if (
      action === "archive-task" &&
      quest &&
      !quest.completed &&
      !ctx.isFocusLocked(ctx.state, quest)
    ) {
      const today = ctx.dayInfo(ctx.state, now).key;
      const day = ctx.state.days[today];
      quest.archivedCommitmentDate = day?.quests.includes(quest.id) ? today : null;
      quest.archivedAt = now;
      for (const day of Object.values(ctx.state.days)) {
        if (!day.settled)
          day.quests = day.quests.filter((id) => id !== quest.id);
      }
      ctx.$("#dialog").close();
      ctx.save();
      ctx.render(now);
      ctx.notify("Task archived. Restore it from Archived Tasks.");
      return;
    }
    if (action === "archived-tasks") {
      const archived = ctx.state.quests.filter(
        (task) => task.archivedAt && !task.deletedAt,
      );
      return ctx.openDialog(
        "Archived tasks",
        archived.length ? (
          archived.map((task, rowIndex) => (
            <React.Fragment key={task?.id ?? task?.key ?? rowIndex}>
              {
                <>
                  <div className={"quest row between"}>
                    {"\n      "}
                    <span>{task.title}</span>
                    {ctx.button("restore-task", "Restore", task.id)}
                  </div>
                </>
              }
            </React.Fragment>
          ))
        ) : (
          <>
            <p className={"muted"}>{"No archived tasks."}</p>
          </>
        ),
        "",
        null,
      );
    }
    if (action === "restore-task" && quest?.archivedAt) {
      delete quest.archivedAt;
      const today = ctx.dayInfo(ctx.state, now).key;
      const day = ctx.state.days[today];
      const restoredToToday = quest.archivedCommitmentDate === today && day && !day.settled;
      if (restoredToToday && !day.quests.includes(quest.id)) day.quests.push(quest.id);
      delete quest.archivedCommitmentDate;
      ctx.$("#dialog").close();
      ctx.save();
      ctx.render(now);
      ctx.notify(restoredToToday ? "Task restored to Today." : "Task restored to Backlog.");
      return;
    }
    if (
      (action === "quest-details" || action === "edit-task-details") &&
      quest
    ) {
      const currentStatus = () =>
        ctx.questColumn(
          quest,
          ctx.state.days[ctx.dayInfo(ctx.state, Date.now()).key]?.quests ?? [],
        );
      const status = currentStatus();
      const statusBadge = () => {
        const key = currentStatus();
        const label =
          key === "backlog"
            ? "Not started"
            : ctx.columns.find(([column]) => column === key)[1];
        return (
          <>
            <span className={"quest-status status-" + key}>
              <i aria-hidden={"true"} />
              {label}
            </span>
          </>
        );
      };
      if (action === "quest-details")
        return ctx.showTaskDetails(quest, statusBadge());
      return ctx.openDialog(
        "Edit task",
        ctx.taskLayout(
          ctx.taskTextFields(quest),
          <>
            {"\n      "}
            <div className={"task-field-pair"}>
              {ctx.taskFocusField(quest.target)}
              {"\n        "}
              {ctx.isFocusLocked(ctx.state, quest) ? (
                <>
                  <div className={"task-detail-status"}>
                    <span className={"muted small"}>{"Status"}</span>
                    {statusBadge()}
                  </div>
                </>
              ) : (
                <>
                  <label>
                    {"Status"}
                    <SelectField name={"status"}>
                      {ctx.columns.map(([key, label], rowIndex) => (
                        <React.Fragment key={key}>
                          {
                            <>
                              <option
                                value={key}
                                {...(key === status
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
                      ))}
                    </SelectField>
                  </label>
                </>
              )}
            </div>
            {"\n      "}
            <label>
              {"Project"}
              <SelectField name={"project"}>
                <option value={""}>{"Unassigned"}</option>
                {"\n        "}
                {ctx.state.projects.map((project, rowIndex) => (
                  <React.Fragment key={project?.id ?? project?.key ?? rowIndex}>
                    {
                      <>
                        <option
                          value={project.id}
                          {...(quest.project === project.id
                            ? {
                                selected: true,
                              }
                            : {})}
                        >
                          {project.name}
                        </option>
                      </>
                    }
                  </React.Fragment>
                ))}
                {"\n      "}
              </SelectField>
            </label>
            {"\n      "}
            {ctx.taskDateField(quest.plannedDate)}
            {ctx.taskScheduleFields(quest)}
            {"\n      "}
            <p className={"muted small"}>
              {"Move the task to Today to commit to the daily cutoff."}
            </p>
            {"\n      "}
            {quest.completed || ctx.isFocusLocked(ctx.state, quest) ? (
              ""
            ) : (
              <>
                <div className={"actions"}>
                  {ctx.button("archive-task", "Archive task", quest.id)}
                </div>
              </>
            )}
          </>,
        ),
        "Save task",
        (data) => {
          const date = data.get("plannedDate");
          if (date && !ctx.validQuestDate(date)) return false;
          const title = data.get("title").trim();
          const target = Number(data.get("target"));
          if (
            !title ||
            !Number.isInteger(target) ||
            target < 1 ||
            target > 1440
          )
            return false;
          const targetStatus = data.get("status");
          if (
            targetStatus &&
            targetStatus !== "done" &&
            !ctx.applyQuestStatus(quest, targetStatus, now)
          )
            return false;
          if (quest.completed && title !== quest.title) {
            const award =
              ctx.state.ledger[ctx.completionAwardIndex(ctx.state, quest)];
            if (award && !award.questId) award.questId = quest.id;
          }
          quest.title = title;
          quest.target = target;
          quest.description = data.get("description").trim();
          const time = ctx.taskTimeFromForm(data, title, quest.description);
          ctx.setTaskScheduleTime(
            quest,
            time,
            time !== ctx.mentionedTaskTime(title, quest.description),
          );
          quest.plannedDate =
            date || (quest.reminderTime ? ctx.dateKey(now) : "");
          ctx.assignTaskProject(
            ctx.state,
            quest,
            ctx.byId(ctx.state.projects, data.get("project"))?.id ?? null,
          );
          return (
            targetStatus !== "done" ||
            ctx.applyQuestStatus(quest, targetStatus, now)
          );
        },
        "task-details",
        "",
        () => {
          ctx.showTaskDetails(quest, statusBadge());
          ctx.$('#form [data-action="edit-task-details"]').focus({
            preventScroll: true,
          });
        },
      );
    }
    if (action === "clear-all-data") {
      ctx.openDialog(
        "Clear all Wayfarer data?",
        <>
          <p>
            {
              "This permanently clears tasks, descriptions, journals, focus history, habit checkmarks, recurring schedules, preferences, and every local backup."
            }
          </p>
          <label>
            {"Type CLEAR to confirm"}
            <input
              name={"confirmation"}
              required={true}
              pattern={"CLEAR"}
              autocomplete={"off"}
              spellCheck={"false"}
              autoFocus={true}
            />
          </label>
        </>,
        "Clear all data",
        (data) => {
          if (data.get("confirmation") !== "CLEAR") return false;
          const result = window.wayfarerProgress.clear();
          if (result.error) {
            ctx.notify(result.error);
            return false;
          }
          ctx.dataGeneration++;
          ctx.focusAudio.stop();
          ctx.finishCardDrag();
          ctx.state = result.state;
          try {
            localStorage.clear();
            sessionStorage.clear();
          } catch {
            // The fresh progress file prevents legacy browser data from being imported.
          }
          ctx.habitMonth = null;
          ctx.scheduleUndo = null;
          ctx.enableProductivity(ctx.state);
          ctx.finishCalendarDrag();
          ctx.questCalendar = null;
          ctx.questWeek = null;
          ctx.questFilters = {
            search: "",
            status: "",
            project: "",
          };
          ctx.reportFilters = {
            preset: "week",
            from: "",
            through: "",
            project: "",
          };
          ctx.state.conversation = [];
          ctx.chosen = null;
          ctx.manualPopup = false;
          ctx.journalDay = ctx.dateKey(Date.now());
          ctx.journalMonth = null;
          ctx.journalMenu = null;
          ctx.removedJournalBlock = null;
          ctx.lastJournalBlock = null;
          ctx.page = "camp";
          ctx.notify(result.warning || "All Wayfarer data cleared.");
          return true;
        },
      );
      ctx.$("#form .primary").classList.add("danger");
      return;
    }
    if (action === "theme" && Object.hasOwn(ctx.themes, key)) {
      ctx.state.settings.theme = key;
      document.documentElement.dataset.theme = key;
      document.querySelectorAll('[data-action="theme"]').forEach((swatch) => {
        swatch.setAttribute("aria-pressed", swatch.dataset.id === key);
      });
      ctx.save();
      return;
    }
    if (action === "dismiss") return ctx.$("#dialog").close();
    if (action === "save-folder") {
      window.wayfarerProgress
        .openFolder()
        .then((error) => {
          if (error)
            ctx.notify(
              "Open this folder in File Explorer: " + ctx.progressPath,
            );
        })
        .catch(() =>
          ctx.notify("Open this folder in File Explorer: " + ctx.progressPath),
        );
      return;
    }
    if (action === "goto-quests") ctx.page = "quests";
    if (action === "commit" && quest) ctx.commit(ctx.state, quest, now);
    if (
      action === "delete-task" &&
      quest &&
      !quest.completed &&
      !quest.deletedAt
    ) {
      return ctx.openDialog(
        "Delete task?",
        <>
          <p>
            {"Remove "}
            <strong>{quest.title}</strong>
            {
              " and cancel its reminder. Logged focus time stays in your reports."
            }
          </p>
        </>,
        "Delete task",
        (_, time) => {
          if (ctx.state.timer?.quest === quest.id) {
            if (ctx.state.timer.shared) {
              ctx.notify(
                "End the shared focus session before deleting this task.",
              );
              return false;
            }
            ctx.pause(ctx.state, time);
            ctx.state.timer = null;
          }
          quest.deletedAt = time;
          for (const day of Object.values(ctx.state.days)) {
            if (!day.settled)
              day.quests = day.quests.filter((id) => id !== quest.id);
          }
          return true;
        },
        "",
        "",
        () => {
          ctx.$("#dialog").close();
          ctx.notify("Task deleted.");
        },
      );
    }
    if (action === "delete-completion" && quest?.completed) {
      return ctx.openDialog(
        "Delete completed task?",
        <>
          <p>
            {"Remove "}
            <strong>{quest.title}</strong>
            {
              " from the task board and reverse its completion XP. Logged focus time stays in your reports."
            }
          </p>
        </>,
        "Delete task",
        (_, time) => {
          const amount = ctx.deleteCompletion(ctx.state, quest, time);
          if (amount === null) {
            ctx.notify("The task could not be removed.");
            return false;
          }
          ctx.notify("Task deleted · " + amount + " completion XP reversed");
          return true;
        },
      );
    }
    const markingDone = action === "complete" && quest && !quest.completed;
    if (markingDone) {
      const endingFocus = ctx.state.timer?.mode === "focus";
      const completedFocus = endingFocus && ctx.state.timer.remaining <= ctx.elapsed(ctx.state.timer, now);
      ctx.complete(ctx.state, quest, now);
      if (endingFocus && !ctx.state.timer)
        ctx.pendingBreak = {
          workspace: ctx.state,
          created: now,
          completed: completedFocus,
        };
      ctx.notify(
        "Task completed · +" +
          ctx.state.ledger.at(-1).amount +
          " XP · " +
          ctx.tierOf(ctx.xpTotal(ctx.state)).name,
      );
    }
    if (action === "focus" || action === "rest") {
      const mode = action === "focus" ? "focus" : "rest";
      if (
        ctx.state.timer &&
        (ctx.state.timer.quest !== (quest?.id ?? null) ||
          ctx.state.timer.mode !== mode)
      ) {
        ctx.notify(
          "End the current session at the Overview before starting another.",
        );
        ctx.page = "camp";
      } else if (!ctx.state.timer) {
        ctx.startOverviewTimer(quest, mode, now);
        ctx.chosen = quest?.id ?? ctx.chosen;
        ctx.page = "camp";
      } else ctx.page = "camp";
    }
    if (action === "pause") ctx.pause(ctx.state, now);
    if (action === "resume" && ctx.state.timer) ctx.state.timer.started = now;
    if (action === "stop" && ctx.state.timer) {
      if (ctx.state.timer.mode === "focus")
        ctx.pendingBreak = {
          workspace: ctx.state,
          created: now,
          completed: false,
        };
      ctx.pause(ctx.state, now);
      ctx.state.timer = null;
      ctx.notify(ctx.pendingBreak?.completed === false ? "Focus ended early. Time logged." : "Session logged.");
    }
    if (action) {
      ctx.save();
      ctx.render(now);
      if (markingDone) {
        const entry = [
          ...ctx.boardView.querySelectorAll("[data-task-entry]"),
        ].find((node) => node.dataset.taskEntry === key);
        (entry?.closest(".kanban-card") ?? entry)?.classList.add(
          "task-completed-pulse",
        );
      }
    }
  });
  ctx.lifecycle.listen(ctx.$("#form"), "submit", (event) => {
    event.preventDefault();
    const now = Date.now();
    ctx.refresh(now);
    ctx.taskSaveNotice = "";
    if (!ctx.submitDialog?.(new FormData(event.currentTarget), now)) return;
    const afterSave = ctx.afterDialogSave;
    if (!afterSave) ctx.$("#dialog").close();
    const saved = ctx.save();
    ctx.render(now);
    if (saved) {
      afterSave?.();
      if (ctx.taskSaveNotice) ctx.notify(ctx.taskSaveNotice);
    }
  });
  ctx.events.on("submit", (event) => {
    if (event.target.id !== "settings-form") return;
    event.preventDefault();
    const data = new FormData(event.target);
    const reminderTime = ctx.readAppTime(data.get("reminderTime"), data.get("reminderTimePeriod"));
    const reminderTimeChanged =
      reminderTime !== (ctx.state.settings.reminderTime ?? "09:00");
    const now = Date.now();
    const reconciled = ctx.recurrence.reconcileElapsed(ctx.state, now);
    if (reconciled) ctx.refresh(now);
    ctx.manualPopup = false;
    const previousSettings = ctx.state.settings;
    ctx.state.settings = {
      ...ctx.state.settings,
      focus: Number(data.get("focus")),
      rest: Number(data.get("rest")),
      cutoff: ctx.readAppTime(data.get("cutoff"), data.get("cutoffPeriod")),
      timeFormat: data.get("timeFormat") === "12" ? "12" : "24",
      floatingTimer: data.has("floatingTimer"),
      keepInTray: data.has("keepInTray"),
      startInTray: data.has("startInTray"),
      timerAlerts: data.has("timerAlerts"),
      timerChime: data.has("timerChime"),
      notificationBell: data.get("notificationBell"),
      dailyReminder: data.has("dailyReminder"),
      reminderTime,
      taskReminderLead: Number(data.get("taskReminderLead")),
    };
    if (reminderTimeChanged) {
      ctx.reminderScheduleVersion++;
      ctx.lastReminderCheck = undefined;
      delete ctx.state.settings.lastTaskReminderDay;
    }
    const saved = ctx.save();
    ctx.settingsSaveSucceeded = saved;
    if (!saved) { ctx.state.settings = previousSettings; ctx.notify('Could not save settings. Your edits are still open.'); return; }
    ctx.refresh();
    ctx.render();
    if (saved) { ctx.settingsDirty = false; ctx.notify("Settings saved."); }
  });
  ctx.settingsDirty = false;
  for (const type of ['input', 'change']) ctx.events.on(type, event => {
    if (event.target.closest?.('#settings-form')) ctx.settingsDirty = true;
  });
  ctx.hasUnsavedChanges = () => (ctx.page === 'journal' && ctx.journalHasChanges()) || (ctx.page === 'settings' && ctx.settingsDirty);
  ctx.guardUnsavedChanges = async () => {
    const journal = ctx.page === 'journal' && ctx.journalHasChanges();
    const settings = ctx.page === 'settings' && ctx.settingsDirty;
    if (!journal && !settings) return true;
    const choice = await confirmUnsaved(journal ? 'Journal' : 'Settings');
    if (choice === 'cancel') return false;
    if (choice === 'discard') {
      if (journal) ctx.discardJournalPage(); else { ctx.settingsDirty = false; ctx.render(); }
      return true;
    }
    if (journal) return ctx.saveJournalPage();
    const form = ctx.$('#settings-form');
    if (!form?.reportValidity()) return false;
    ctx.settingsSaveSucceeded = false;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return ctx.settingsSaveSucceeded;
  };
  window.wayfarerWindow.onCloseRequest?.(async () => window.wayfarerWindow.confirmClose(await ctx.guardUnsavedChanges()));
  ctx.events.on("input", (event) => {
    if (event.target.id !== "focus-volume") return;
    ctx.state.settings.focusVolume = Number(event.target.value) / 100;
    ctx.$("#focus-volume-label").textContent = event.target.value + "%";
    ctx.save();
  });
  ctx.events.on("change", async (event) => {
    if (event.target.id === "fullscreen-background-file") {
      ctx.saveFullscreenBackground(event.target.files[0], event.target);
      return;
    }
    if (
      event.target.id === "fullscreen-theme" &&
      Object.hasOwn(ctx.fullscreenThemes, event.target.value)
    ) {
      ctx.state.settings.fullscreenTheme = event.target.value;
      ctx.$(".fullscreen-background-setting").hidden =
        ctx.activeFullscreenTheme() !== "background";
      ctx.save();
      return;
    }
    if (
      event.target.id === "interface-font" &&
      Object.hasOwn(ctx.fonts, event.target.value)
    ) {
      ctx.state.settings.font = event.target.value;
      document.documentElement.dataset.font = ctx.state.settings.font;
      ctx.save();
      return;
    }
    if (event.target.id === "focus-sound") {
      ctx.state.settings.focusSound = event.target.value;
      ctx.save();
      return;
    }
    if (event.target.id !== "journal-date" || !event.target.value) return;
    if (ctx.hasUnsavedChanges() && !(await ctx.guardUnsavedChanges())) { event.target.value = ctx.journalDay; return; }
    ctx.journalDay = event.target.value;
    ctx.journalMonth = null;
    ctx.render();
  });
  ctx.lifecycle.own(
    window.wayfarerTimer.onVisibility((visible) => {
      ctx.popupVisible = visible;
      ctx.$("#open-popout").textContent = visible
        ? "Close pop-out timer"
        : "Open pop-out timer";
    }),
  );
  ctx.render();
  ctx.refresh();
  ctx.syncPopup();
  ctx.syncFocusAudio();
  ctx.lifecycle.own(
    window.wayfarerTimer.onToggle((expected) => {
      const now = Date.now();
      ctx.refresh(now);
      const timer = ctx.state.timer;
      if (
        window.wayfarerCloudAccount &&
        ctx.state.cloudWorkspaceSync?.enabled &&
        ((timer?.shared &&
          timer.started === expected.started &&
          timer.created === expected.created) ||
          (expected.breakReady && !ctx.useLocalTimer()))
      ) {
        ctx.runSharedTimerAction(
          expected.breakReady
            ? "rest"
            : timer.started === null
              ? "resume"
              : "pause",
        );
        return;
      }
      if (expected.breakReady) {
        if (
          ctx.breakOffer()?.created !== expected.created ||
          !ctx.startOverviewTimer(null, "rest", now)
        )
          return;
      } else {
        if (
          !timer ||
          timer.started !== expected.started ||
          timer.created !== expected.created
        )
          return;
        if (timer.started === null) timer.started = now;
        else ctx.pause(ctx.state, now);
      }
      ctx.save();
      if (ctx.page === "camp") ctx.render(now);
    }),
  );
  ctx.lifecycle.own(
    window.wayfarerNotifications.onOpenCentre(async () => {
      if (document.fullscreenElement)
        await document.exitFullscreen().catch(() => {});
      ctx.page = "notifications";
      ctx.render();
    }),
  );
  ctx.lifecycle.own(
    window.wayfarerNotifications.onOpenOverview(async () => {
      if (document.fullscreenElement)
        await document.exitFullscreen().catch(() => {});
      ctx.page = "camp";
      ctx.render();
      ctx.$(".overview-plan")?.scrollIntoView({
        block: "nearest",
      });
    }),
  );
  const windowControls = document.querySelector(".window-controls");
  ctx.lifecycle.listen(ctx.windowControls, "click", (event) => {
    const button = event.target.closest("[data-window-control]");
    if (!button) return;
    event.stopPropagation();
    window.wayfarerWindow.control(button.dataset.windowControl);
  });
  ctx.lifecycle.own(
    window.wayfarerWindow.onMaximized((maximized) => {
      const button = ctx.windowControls.querySelector(
        '[data-window-control="maximize"]',
      );
      const label = maximized ? "Restore window" : "Maximize";
      button.dataset.maximized = maximized;
      button.setAttribute("aria-label", label);
    }),
  );
  ctx.lifecycle.own(window.wayfarerWindow.onStopAlarm(ctx.dismissRingingAlarm));
  ctx.lifecycle.own(
    window.wayfarerWindow.onOpenPopout(() => ctx.syncPopup(true)),
  );
  ctx.lifecycle.interval(ctx.refresh, 250);
}
