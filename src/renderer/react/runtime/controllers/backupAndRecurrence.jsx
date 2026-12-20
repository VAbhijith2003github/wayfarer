import { DateField } from "../../components/DateField";
import React from "react";
import * as Views from "../../features/priorityTools";
export function installBackupAndRecurrence(ctx) {
  Object.defineProperties(ctx, {
    repeatCadences: {
      get: () => repeatCadences,
    },
    repeatDayNames: {
      get: () => repeatDayNames,
    },
    validRepeatInterval: {
      get: () => validRepeatInterval,
    },
    recurrenceFields: {
      get:
        () =>
        (...args) => (
          <Views.RecurrenceFields rule={args[0]} allowOnce={args[1]} />
        ),
    },
    recurringManager: {
      get: () => recurringManager,
    },
    editRecurringSchedule: {
      get: () => editRecurringSchedule,
    },
    backupControls: {
      get:
        () =>
        (...args) => <Views.BackupControls />,
    },
    browseBackups: {
      get: () => browseBackups,
    },
    backupCounts: {
      get: () => backupCounts,
    },
    showRestorePreview: {
      get: () => showRestorePreview,
    },
    undoSchedule: {
      get: () => undoSchedule,
    },
    moveCalendarQuest: {
      get: () => moveCalendarQuest,
    },
    calendarDrag: {
      get: () => calendarDrag,
      set: (value) => {
        calendarDrag = value;
      },
    },
    calendarScroll: {
      get: () => calendarScroll,
      set: (value) => {
        calendarScroll = value;
      },
    },
    suppressCalendarClick: {
      get: () => suppressCalendarClick,
      set: (value) => {
        suppressCalendarClick = value;
      },
    },
    calendarTarget: {
      get: () => calendarTarget,
    },
    finishCalendarDrag: {
      get: () => finishCalendarDrag,
    },
    calendarAutoScroll: {
      get: () => calendarAutoScroll,
    },
  });
  const repeatCadences = {
    daily: "Every day",
    weekdays: "Weekdays",
    weekly: "Weekly on the planned day",
    custom: "Custom days",
  };
  const repeatDayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const validRepeatInterval = (weeks) =>
    Number.isInteger(weeks) && weeks >= 1 && weeks <= 8;
  function recurringManager() {
    const rules = ctx.state.recurringQuests ?? [];
    const today = ctx.dayInfo(ctx.state, Date.now()).key;
    const upcoming = new Map();
    for (const task of ctx.state.quests) {
      if (
        !task.recurrenceId ||
        task.completed ||
        task.deletedAt ||
        task.archivedAt ||
        task.recurrenceHidden ||
        task.plannedDate < today
      )
        continue;
      if (
        !upcoming.has(task.recurrenceId) ||
        task.plannedDate < upcoming.get(task.recurrenceId)
      ) {
        upcoming.set(task.recurrenceId, task.plannedDate);
      }
    }
    ctx.openDialog(
      "Recurring tasks",
      <>
        <div className={"row between recurring-toolbar"}>
          {"\n    "}
          <p className={"muted small"}>
            {"Manage schedules and upcoming occurrences."}
          </p>
          {"\n    "}
          <button type={"button"} className={"primary"} data-repeat-create={""}>
            {"New recurring task"}
          </button>
        </div>
        {"\n    "}
        <div className={"recurring-list"}>
          {rules.length ? (
            rules.map((rule, rowIndex) => {
              const days = ctx.repeatDayNames
                .filter((_, index) => rule.weekdays?.includes(index))
                .join(", ");
              const cadence =
                rule.cadence === "custom"
                  ? days +
                    (rule.interval > 1
                      ? " · Every " + rule.interval + " weeks"
                      : " · Every week")
                  : rule.cadence === "weekly"
                    ? "Weekly · " +
                      ctx.repeatDayNames[
                        new Date(rule.startDate + "T12:00:00").getDay()
                      ]
                    : (ctx.repeatCadences[rule.cadence] ?? rule.cadence);
              const project = ctx.byId(ctx.state.projects, rule.project);
              const next = rule.active ? upcoming.get(rule.id) : "";
              return (
                <React.Fragment key={rule?.id ?? rule?.key ?? rowIndex}>
                  {
                    <>
                      <article className={"recurring-rule"}>
                        {"\n        "}
                        <div className={"row between"}>
                          <h3>{rule.title}</h3>
                          <span
                            className={
                              "recurring-status " +
                              (rule.active ? "gold" : "muted")
                            }
                          >
                            {rule.active ? "Active" : "Paused"}
                          </span>
                        </div>
                        {"\n        "}
                        {rule.description ? (
                          <>
                            <p className={"recurring-description"}>
                              {rule.description}
                            </p>
                          </>
                        ) : (
                          ""
                        )}
                        {"\n        "}
                        <dl>
                          <div>
                            <dt>{"Repeats"}</dt>
                            <dd>{cadence}</dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>{"Next task"}</dt>
                            <dd>{next ? ctx.dayLabel(next) : "—"}</dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>{"Focus target"}</dt>
                            <dd>
                              {rule.target}
                              {" min"}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>{"Project"}</dt>
                            <dd>{project?.name ?? "Unassigned"}</dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>{"Starts"}</dt>
                            <dd>{ctx.dayLabel(rule.startDate)}</dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>{"Ends"}</dt>
                            <dd>
                              {rule.endDate
                                ? ctx.dayLabel(rule.endDate)
                                : "No end date"}
                            </dd>
                          </div>
                        </dl>
                        {"\n        "}
                        <div className={"actions"}>
                          <button type={"button"} data-repeat-edit={rule.id}>
                            {"Edit schedule"}
                          </button>
                          <button type={"button"} data-repeat-toggle={rule.id}>
                            {rule.active ? "Pause" : "Resume"}
                          </button>
                        </div>
                        {"\n      "}
                      </article>
                    </>
                  }
                </React.Fragment>
              );
            })
          ) : (
            <>
              <div className={"quest-view-empty"}>
                <h3>{"No recurring tasks yet"}</h3>
                <p className={"muted"}>
                  {"Create a recurring task and choose when it repeats."}
                </p>
              </div>
            </>
          )}
        </div>
      </>,
      "",
      null,
      "recurring",
    );
  }
  function editRecurringSchedule(rule) {
    ctx.$("#dialog").close();
    ctx.openDialog(
      "Edit recurring schedule",
      <>
        <div className={"stack"}>
          {"\n    "}
          <h3>{rule.title}</h3>
          {"\n    "}
          <p className={"muted small"}>
            {
              "Changes apply to upcoming tasks that haven\u2019t been started, committed, or rescheduled."
            }
          </p>
          {"\n    "}
          <label>
            {"Start date"}
            <DateField
              type={"date"}
              name={"repeatStart"}
              min={"1900-01-01"}
              max={"9999-12-31"}
              defaultValue={rule.startDate}
              required={true}
            />
          </label>
          {"\n    "}
          {ctx.recurrenceFields(rule)}
        </div>
      </>,
      "Save schedule",
      (data, now) => {
        const cadence = data.get("recurrence");
        const startDate = data.get("repeatStart");
        const endDate = data.get("repeatEnd");
        const weekdays = data.getAll("repeatDays").map(Number);
        const interval = Number(data.get("repeatInterval") || 1);
        if (
          !Object.hasOwn(ctx.repeatCadences, cadence) ||
          !ctx.validQuestDate(startDate) ||
          (endDate && (!ctx.validQuestDate(endDate) || endDate < startDate)) ||
          (cadence === "custom" &&
            (!weekdays.length || !ctx.validRepeatInterval(interval)))
        ) {
          ctx.notify(
            "Choose valid dates, repeat days, and an interval from 1 to 8 weeks.",
          );
          return false;
        }
        ctx.recurrence.editSchedule(
          ctx.state,
          rule,
          {
            cadence,
            startDate,
            endDate,
            weekdays,
            interval,
          },
          now,
        );
        ctx.notify("Recurring schedule saved.");
        return true;
      },
    );
  }
  async function browseBackups() {
    const result = await window.wayfarerProgress.backups();
    if (result.error) return ctx.notify(result.error);
    ctx.openDialog(
      "Local backups",
      <>
        <p className={"muted small"}>
          {
            "Choose a recovery point to preview. Your workspace changes only after you confirm Restore backup."
          }
        </p>
        <div className={"backup-list"}>
          {result.backups.length ? (
            result.backups.map((item, rowIndex) => (
              <React.Fragment key={item?.id ?? item?.key ?? rowIndex}>
                {
                  <>
                    <div className={"backup-entry"}>
                      <div>
                        <strong>
                          {
                            {
                              daily: "Daily recovery point",
                              manual: "Manual backup",
                              "before-restore": "Before restore",
                            }[item.reason]
                          }
                        </strong>
                        <div className={"small muted"}>
                          {ctx
                            .appTimeFormatter({
                              dateStyle: "medium",
                              hour: undefined,
                              minute: undefined,
                              timeStyle: "short",
                            })
                            .format(Number(item.id.split("_")[2]))}
                        </div>
                        <div className={"small muted"}>
                          {item.quests}
                          {item.quests === 1 ? " task \xB7 " : " tasks \xB7 "}
                          {item.journals}
                          {item.journals === 1 ? " journal page" : " journal pages"}
                        </div>
                      </div>
                      <button type={"button"} data-backup-preview={item.id}>
                        {"Preview"}
                      </button>
                    </div>
                  </>
                }
              </React.Fragment>
            ))
          ) : (
            <>
              <p className={"muted"}>
                {"No backups yet. Create your first backup in Settings."}
              </p>
            </>
          )}
        </div>
      </>,
      "",
      null,
    );
  }
  function backupCounts(data) {
    return {
      quests: data.quests.filter((q) => !q.deletedAt && !q.recurrenceHidden)
        .length,
      completed: data.quests.filter((q) => !q.deletedAt && q.completed).length,
      journals: new Set([
        ...Object.keys(data.journal),
        ...Object.keys(data.journalBlocks ?? {}),
        ...Object.keys(data.journalTitles ?? {}),
      ]).size,
      xp: ctx.xpTotal(data),
      sessions: data.sessions.length,
      habits: Object.values(data.habitMonths ?? {}).reduce(
        (n, rows) => n + rows.length,
        0,
      ),
    };
  }
  function showRestorePreview(result) {
    if (result.error) return ctx.notify(result.error);
    if (result.canceled) return;
    const current = ctx.backupCounts(ctx.state);
    const labels = {
      xp: "XP",
      quests: "Tasks",
      completed: "Completed",
      journals: "Journal pages",
      sessions: "Focus / break sessions",
      habits: "Monthly habit rows",
    };
    if (ctx.$("#dialog").open) ctx.$("#dialog").close();
    ctx.openDialog(
      "Restore this backup?",
      <>
        <p className={"backup-source"}>{result.name}</p>
        <p className={"muted small"}>
          {result.summary.savedAt
            ? "Saved " +
              ctx
                .appTimeFormatter({
                  dateStyle: "medium",
                  hour: undefined,
                  minute: undefined,
                  timeStyle: "short",
                })
                .format(new Date(result.summary.savedAt))
            : "Backup date unavailable"}
        </p>
        {"\n "}
        <table className={"restore-comparison"}>
          <thead>
            <tr>
              <th>{"Progress"}</th>
              <th>{"Current"}</th>
              <th>{"Backup"}</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(labels).map(([key, label], rowIndex) => (
              <React.Fragment key={key}>
                {
                  <>
                    <tr>
                      <th>{label}</th>
                      <td>{current[key]}</td>
                      <td>{result.summary[key]}</td>
                    </tr>
                  </>
                }
              </React.Fragment>
            ))}
          </tbody>
        </table>
        {"\n "}
        <p className={"muted small"}>
          {
            "This replaces your current workspace. A safety backup is created first, and running timers are stopped."
          }
        </p>
      </>,
      "Restore backup",
      () => {
        const button = ctx.$("#form .primary");
        if (button.disabled || !ctx.save()) return false;
        ctx.dataGeneration++;
        ctx.restoringBackup = true;
        ctx.focusAudio.stop();
        button.disabled = true;
        button.textContent = "Restoring…";
        window.wayfarerProgress
          .restore(result.token)
          .then((restored) => {
            if (restored.error) {
              ctx.restoringBackup = false;
              ctx.syncFocusAudio();
              button.disabled = false;
              button.textContent = "Restore backup";
              ctx.notify(restored.error);
              if (restored.requiresReload) {
                ctx.focusAudio.stop();
                document
                  .querySelectorAll("button,input,select,textarea")
                  .forEach((e) => (e.disabled = true));
              }
              return;
            }
            ctx.restoringBackup = false;
            ctx.dataGeneration++;
            ctx.focusAudio.stop();
            ctx.finishCardDrag();
            ctx.finishCalendarDrag();
            ctx.scheduleUndo = null;
            ctx.state = restored.state;
            ctx.enableProductivity(ctx.state);
            ctx.state.conversation ??= [];
            ctx.chosen = null;
            ctx.manualPopup = false;
            ctx.habitMonth = null;
            ctx.questCalendar = null;
            ctx.questWeek = null;
            ctx.questFilters = {
              search: "",
              status: "",
              project: "",
            };
            ctx.journalDay = ctx.dateKey(Date.now());
            ctx.journalMonth = null;
            ctx.closeJournalMenu();
            ctx.removedJournalBlock = null;
            ctx.lastJournalBlock = null;
            ctx.reportFilters = {
              preset: "week",
              from: "",
              through: "",
              project: "",
            };
            ctx.page = "camp";
            ctx.$("#dialog").close();
            ctx.syncPopup();
            ctx.render();
            ctx.notify(
              restored.warning ||
                "Backup restored. Your previous workspace is saved in local backups.",
            );
          })
          .catch(() => {
            ctx.restoringBackup = false;
            ctx.syncFocusAudio();
            button.disabled = false;
            button.textContent = "Restore backup";
            ctx.notify("Restore could not finish. Try again.");
          });
        return false;
      },
    );
  }
  function undoSchedule() {
    if (!ctx.scheduleUndo) return;
    const { id, from, to } = ctx.scheduleUndo;
    const quest = ctx.state.quests.find((q) => q.id === id);
    ctx.scheduleUndo = null;
    if (!quest || quest.deletedAt || quest.plannedDate !== to) {
      ctx.render();
      return ctx.notify(
        "This quest changed after the move. Open its details to choose a date.",
      );
    }
    if (from === undefined) delete quest.plannedDate;
    else quest.plannedDate = from;
    ctx.save();
    ctx.render();
    ctx.notify("Date move undone.");
  }
  function moveCalendarQuest(id, date) {
    const quest = ctx.state.quests.find(
      (q) => q.id === id && !q.deletedAt && !q.recurrenceHidden,
    );
    if (
      !quest ||
      !ctx.validQuestDate(date) ||
      ctx.questDisplayDate(ctx.state, quest) === date
    )
      return;
    ctx.scheduleUndo = {
      id,
      from: quest.plannedDate,
      to: date,
    };
    quest.plannedDate = date;
    ctx.save();
    ctx.render();
    clearTimeout(ctx.noticeTimer);
    ctx.regions.render(
      ctx.$("#notice"),
      <>
        <span>
          {"Quest moved to "}
          {ctx.dayLabel(date)}
          {"."}
        </span>{" "}
        <button type={"button"} data-priority={"undo-schedule"}>
          {"Undo"}
        </button>
      </>,
    );
    ctx.noticeTimer = ctx.lifecycle.timeout(() => {
      ctx.regions.text(ctx.$("#notice"), "");
    }, 10000);
  }
  let calendarDrag = null;
  let calendarScroll = null;
  let suppressCalendarClick = 0;
  function calendarTarget(x, y) {
    return document.elementFromPoint(x, y)?.closest("[data-calendar-day]");
  }
  function finishCalendarDrag() {
    if (!ctx.calendarDrag) return;
    const drag = ctx.calendarDrag;
    ctx.calendarDrag = null;
    cancelAnimationFrame(ctx.calendarScroll);
    drag.preview?.remove();
    drag.source.classList.remove("calendar-dragging");
    if (ctx.boardView.hasPointerCapture(drag.pointer))
      ctx.boardView.releasePointerCapture(drag.pointer);
    document
      .querySelectorAll(".calendar-drop-target")
      .forEach((e) => e.classList.remove("calendar-drop-target"));
  }
  function calendarAutoScroll() {
    if (!ctx.calendarDrag?.active) return;
    const { x, y } = ctx.calendarDrag;
    const edge = 60;
    if (y > innerHeight - edge) window.scrollBy(0, 12);
    else if (y < edge) window.scrollBy(0, -12);
    const scroll = document.querySelector(".quest-calendar-scroll");
    if (scroll) {
      const box = scroll.getBoundingClientRect();
      if (x > box.right - 35) scroll.scrollLeft += 10;
      else if (x < box.left + 35) scroll.scrollLeft -= 10;
    }
    document
      .querySelectorAll(".calendar-drop-target")
      .forEach((e) => e.classList.remove("calendar-drop-target"));
    ctx.calendarTarget(x, y)?.classList.add("calendar-drop-target");
    ctx.calendarScroll = requestAnimationFrame(ctx.calendarAutoScroll);
  }
  ctx.lifecycle.listen(ctx.boardView, "pointerdown", (event) => {
    const source = event.target.closest("[data-calendar-quest]");
    if (!source || ctx.calendarDrag || event.button !== 0 || !event.isPrimary)
      return;
    ctx.calendarDrag = {
      id: source.dataset.calendarQuest,
      source,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      active: false,
    };
    ctx.boardView.setPointerCapture(event.pointerId);
  });
  ctx.lifecycle.listen(ctx.boardView, "pointermove", (event) => {
    const drag = ctx.calendarDrag;
    if (!drag || drag.pointer !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (
      !drag.active &&
      Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 7
    )
      return;
    if (!drag.active) {
      drag.active = true;
      drag.source.classList.add("calendar-dragging");
      drag.preview = document.createElement("div");
      drag.preview.className = "kanban-drag-preview";
      drag.preview.textContent = ctx.state.quests.find(
        (q) => q.id === drag.id,
      ).title;
      document.body.append(drag.preview);
      ctx.calendarScroll = requestAnimationFrame(ctx.calendarAutoScroll);
    }
    drag.preview.style.left =
      Math.max(8, Math.min(drag.x + 12, innerWidth - 230)) + "px";
    drag.preview.style.top =
      Math.max(8, Math.min(drag.y + 12, innerHeight - 55)) + "px";
    drag.preview.style.width = "215px";
    event.preventDefault();
  });
  ctx.lifecycle.listen(ctx.boardView, "pointerup", (event) => {
    const drag = ctx.calendarDrag;
    if (!drag || drag.pointer !== event.pointerId) return;
    const target = drag.active
      ? ctx.calendarTarget(event.clientX, event.clientY)?.dataset.calendarDay
      : null;
    const active = drag.active;
    const source = drag.source;
    ctx.finishCalendarDrag();
    if (active) {
      ctx.suppressCalendarClick = performance.now() + 350;
      if (target) ctx.moveCalendarQuest(drag.id, target);
    } else {
      source.click();
      ctx.suppressCalendarClick = performance.now() + 350;
    }
  });
  ctx.lifecycle.listen(ctx.boardView, "pointercancel", ctx.finishCalendarDrag);
  ctx.lifecycle.listen(
    ctx.boardView,
    "lostpointercapture",
    ctx.finishCalendarDrag,
  );
  ctx.lifecycle.listen(
    ctx.boardView,
    "click",
    (event) => {
      if (performance.now() < ctx.suppressCalendarClick) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
  ctx.events.on("keydown", (event) => {
    if (event.key === "Escape") {
      if (ctx.calendarDrag?.active)
        ctx.suppressCalendarClick = performance.now() + 350;
      ctx.finishCalendarDrag();
    }
  });
  ctx.events.on("change", (event) => {
    if (event.target.name !== "recurrence") return;
    const fields = event.target.closest(".repeat-fields");
    fields.querySelector(".repeat-custom").hidden =
      event.target.value !== "custom";
    fields.querySelector(".repeat-end").hidden = event.target.value === "once";
    fields.querySelector("[name=repeatInterval]").disabled =
      event.target.value !== "custom";
    fields.querySelector("[name=repeatEnd]").disabled =
      event.target.value === "once";
  });
  ctx.events.on("click", async (event) => {
    if (ctx.restoringBackup) return;
    if (event.target.closest("[data-repeat-create]")) {
      ctx.$("#dialog").close();
      ctx.newQuest("backlog", "", null, true);
      return;
    }
    const edit = event.target.closest("[data-repeat-edit]");
    if (edit) {
      const rule = (ctx.state.recurringQuests ?? []).find(
        (item) => item.id === edit.dataset.repeatEdit,
      );
      if (rule) ctx.editRecurringSchedule(rule);
      return;
    }
    const toggle = event.target.closest("[data-repeat-toggle]");
    if (toggle) {
      const rule = ctx.state.recurringQuests.find(
        (r) => r.id === toggle.dataset.repeatToggle,
      );
      ctx.recurrence.setActive(ctx.state, rule, !rule.active);
      ctx.save();
      ctx.$("#dialog").close();
      ctx.render();
      ctx.recurringManager();
      return;
    }
    const preview = event.target.closest("[data-backup-preview]");
    if (preview) {
      ctx.showRestorePreview(
        await window.wayfarerProgress.previewBackup(
          preview.dataset.backupPreview,
        ),
      );
      return;
    }
    const control = event.target.closest("[data-priority]");
    if (!control) return;
    const action = control.dataset.priority;
    if (action === "recurring") return ctx.recurringManager();
    if (action === "undo-schedule") return ctx.undoSchedule();
    if (action === "backups") return ctx.browseBackups();
    if (!ctx.save()) return;
    if (action === "snapshot") {
      const result = await window.wayfarerProgress.snapshot();
      ctx.notify(result.error || "Backup created. Find it in local backups.");
    }
    if (action === "export") {
      const result = await window.wayfarerProgress.exportBackup();
      if (!result.canceled) ctx.notify(result.error || "Backup exported.");
    }
    if (action === "choose-restore")
      ctx.showRestorePreview(await window.wayfarerProgress.chooseRestore());
  });
  ctx.lifecycle.listen(document.querySelector("#dialog"), "cancel", (event) => {
    if (ctx.restoringBackup) event.preventDefault();
  });
}
