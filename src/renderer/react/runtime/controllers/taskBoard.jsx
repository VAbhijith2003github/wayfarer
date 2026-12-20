import { default as domainCalculations } from "../../../../domain/task-dates";
import React from "react";
import * as Views from "../../features/questViews";
export function installTaskBoard(ctx) {
  const {
    validQuestDate,
    questDisplayDate,
    shiftQuestDay,
    questCalendarMonth,
    questWeekDays,
    collapseRecurringTasks,
  } = domainCalculations;
  Object.defineProperties(ctx, {
    questDateKey: {
      get: () => questDateKey,
    },
    validQuestDate: {
      get: () => validQuestDate,
    },
    questDisplayDate: {
      get: () => questDisplayDate,
    },
    shiftQuestDay: {
      get: () => shiftQuestDay,
    },
    questCalendarMonth: {
      get: () => questCalendarMonth,
    },
    questWeekDays: {
      get: () => questWeekDays,
    },
    questCalendar: {
      get: () => questCalendar,
      set: (value) => {
        questCalendar = value;
      },
    },
    questWeek: {
      get: () => questWeek,
      set: (value) => {
        questWeek = value;
      },
    },
    questFilters: {
      get: () => questFilters,
      set: (value) => {
        questFilters = value;
      },
    },
    questViews: {
      get: () => questViews,
    },
    chosenQuestView: {
      get: () => chosenQuestView,
    },
    collapseRecurringTasks: {
      get: () => collapseRecurringTasks,
    },
    recurringTaskBadge: {
      get: () => recurringTaskBadge,
    },
    boardSelection: {
      get: () => boardSelection,
    },
    questStatusBadge: {
      get:
        () =>
        (...args) => (
          <Views.QuestStatusBadge quest={args[0]} todayIds={args[1]} />
        ),
    },
    questViewControls: {
      get:
        () =>
        (...args) => (
          <Views.QuestViewControls selected={args[0]} count={args[1]} helpText={args[2]} />
        ),
    },
    questBoard: {
      get:
        () =>
        (...args) => (
          <Views.TasksPage todayIds={args[0]} day={args[1]} now={args[2]} />
        ),
    },
    questScheduleHeader: {
      get:
        () =>
        (...args) => (
          <Views.QuestScheduleHeader
            title={args[0]}
            subtitle={args[1]}
            kind={args[2]}
            values={args[3]}
          />
        ),
    },
    questCalendarView: {
      get:
        () =>
        (...args) => (
          <Views.QuestCalendarView
            quests={args[0]}
            todayIds={args[1]}
            day={args[2]}
          />
        ),
    },
    questUnscheduled: {
      get:
        () =>
        (...args) => (
          <Views.QuestUnscheduled quests={args[0]} todayIds={args[1]} />
        ),
    },
    questListView: {
      get:
        () =>
        (...args) => (
          <Views.QuestListView
            quests={args[0]}
            todayIds={args[1]}
            now={args[2]}
          />
        ),
    },
    questTimelineView: {
      get:
        () =>
        (...args) => (
          <Views.QuestTimelineView
            quests={args[0]}
            todayIds={args[1]}
            day={args[2]}
            now={args[3]}
          />
        ),
    },
  });
  const questDateKey = ctx.dateKey;
  let questCalendar = null;
  let questWeek = null;
  let questFilters = {
    search: "",
    status: "",
    project: "",
  };
  const questViews = {
    kanban: "Kanban",
    calendar: "Calendar",
    list: "List",
    timeline: "Timeline",
  };
  const chosenQuestView = () =>
    Object.hasOwn(ctx.questViews, ctx.state.settings.questView)
      ? ctx.state.settings.questView
      : "kanban";
  const recurringTaskBadge = (task) =>
    task.recurrenceId ? (
      <>
        <span className={"task-recurring-badge"}>{"Recurring"}</span>
      </>
    ) : (
      ""
    );
  function boardSelection(
    todayIds,
    today = ctx.dayInfo(ctx.state, Date.now()).key,
  ) {
    const query = ctx.questFilters.search.trim().toLocaleLowerCase();
    const tasks = ctx.state.quests.filter(
      (quest) =>
        !quest.deletedAt &&
        !quest.archivedAt &&
        !quest.recurrenceHidden &&
        (!ctx.questFilters.status ||
          ctx.questColumn(quest, todayIds) === ctx.questFilters.status) &&
        (!ctx.questFilters.project ||
          quest.project === ctx.questFilters.project) &&
        (!query ||
          [
            quest.title,
            quest.description,
            ctx.byId(ctx.state.projects, quest.project)?.name,
          ].some((text) =>
            String(text ?? "")
              .toLocaleLowerCase()
              .includes(query),
          )),
    );
    return ["kanban", "list"].includes(ctx.chosenQuestView())
      ? ctx.collapseRecurringTasks(
          tasks,
          today,
          todayIds,
          ctx.state.timer?.quest,
        )
      : tasks;
  }
  ctx.lifecycle.listen(ctx.boardView, "click", (event) => {
    const period = event.target.closest("[data-timeline-mode]");
    if (period) {
      ctx.state.settings.timelineMode = period.dataset.timelineMode;
      ctx.save();
      ctx.render();
      ctx.boardView
        .querySelector(
          '[data-timeline-mode="' + ctx.state.settings.timelineMode + '"]',
        )
        ?.focus();
      return;
    }
    const view = event.target.closest("[data-qv-view]");
    if (view) {
      const next = view.dataset.qvView;
      const current = ctx.chosenQuestView();
      if (next === current) {
        ctx.activeViewAnimation?.cancel();
        return;
      }
      ctx.finishCardDrag();
      const views = Object.keys(ctx.questViews);
      const direction = Math.sign(views.indexOf(next) - views.indexOf(current));
      ctx.state.settings.questView = next;
      ctx.save();
      ctx.render();
      ctx.boardView.querySelector(`[data-qv-view="${next}"]`)?.focus({
        preventScroll: true,
      });
      const viewport = ctx.boardView.querySelector(".task-view-window");
      ctx.swipeViews(viewport, direction);
      return;
    }
    if (event.target.closest("[data-qv-clear]")) {
      const search = ctx.boardView.querySelector("#quest-search");
      if (search) search.value = "";
      ctx.questFilters = {
        search: "",
        status: "",
        project: "",
      };
      ctx.render();
      const resetSearch = ctx.boardView.querySelector("#quest-search");
      if (resetSearch) {
        resetSearch.value = "";
        resetSearch.focus();
      }
      return;
    }
    const add = event.target.closest("[data-qv-add]");
    if (add) {
      ctx.newQuest("backlog", add.dataset.qvAdd);
      return;
    }
    const nav = event.target.closest("[data-qv-nav]");
    if (!nav) return;
    const [kind, direction] = nav.dataset.qvNav.split("-");
    const today = ctx.dayInfo(ctx.state, Date.now()).key;
    if (kind === "day") {
      const date = ctx.dateKey(Date.now());
      const next =
        direction === "today"
          ? date
          : ctx.shiftQuestDay(
              ctx.plannerDate ?? date,
              direction === "next" ? 1 : -1,
            );
      if (ctx.validQuestDate(next)) ctx.plannerDate = next;
    } else if (kind === "month") {
      if (direction === "today") ctx.questCalendar = today.slice(0, 7);
      else {
        const date = new Date(
          (ctx.questCalendar ?? today.slice(0, 7)) + "-01T12:00:00",
        );
        date.setMonth(date.getMonth() + (direction === "next" ? 1 : -1));
        const key = ctx.dateKey(date);
        if (ctx.validQuestDate(key)) ctx.questCalendar = key.slice(0, 7);
      }
    } else {
      const next =
        direction === "today"
          ? today
          : ctx.shiftQuestDay(
              ctx.questWeek ?? today,
              direction === "next" ? 7 : -7,
            );
      if (ctx.validQuestDate(next)) ctx.questWeek = next;
    }
    ctx.render();
  });
  ctx.lifecycle.listen(ctx.boardView, "change", (event) => {
    if (
      event.target.id === "planner-date" &&
      ctx.validQuestDate(event.target.value)
    ) {
      ctx.plannerDate = event.target.value;
      ctx.render();
      document.querySelector("#planner-date")?.focus();
    }
    if (
      event.target.id === "quest-week-picker" &&
      event.target.validity.valid &&
      ctx.validQuestDate(event.target.value)
    ) {
      ctx.questWeek = event.target.value;
      ctx.render();
      document.querySelector("#quest-week-picker").focus();
    }
    const field = event.target.dataset.qvFilter;
    if (field) {
      ctx.questFilters[field] = event.target.value;
      ctx.render();
      document.querySelector('[data-qv-filter="' + field + '"]').focus();
    }
    if (
      event.target.id === "quest-month-picker" &&
      event.target.validity.valid &&
      ctx.validQuestDate(event.target.value + "-01")
    ) {
      ctx.questCalendar = event.target.value;
      ctx.render();
      document.querySelector("#quest-month-picker").focus();
    }
  });
  ctx.lifecycle.listen(ctx.boardView, "input", (event) => {
    if (event.target.id !== "quest-search") return;
    const caret = event.target.selectionStart;
    ctx.questFilters.search = event.target.value;
    ctx.render();
    const input = document.querySelector("#quest-search");
    input.focus();
    input.setSelectionRange(caret, caret);
  });
}
