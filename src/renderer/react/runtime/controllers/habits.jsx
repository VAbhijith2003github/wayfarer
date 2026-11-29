import React from "react";
import * as Views from "../../features/habits";
export function installHabits(ctx) {
  Object.defineProperties(ctx, {
    habitMonth: {
      get: () => habitMonth,
      set: (value) => {
        habitMonth = value;
      },
    },
    habitMonthInfo: {
      get: () => habitMonthInfo,
    },
    visibleHabits: {
      get: () => visibleHabits,
    },
    habitCheckCount: {
      get: () => habitCheckCount,
    },
    habitTotal: {
      get: () => habitTotal,
    },
    habitTable: {
      get:
        () =>
        (...args) => (
          <Views.HabitTable
            habits={args[0]}
            days={args[1]}
            today={args[2]}
            info={args[3]}
          />
        ),
    },
    habitTracker: {
      get:
        () =>
        (...args) => <Views.HabitsPage />,
    },
    editHabit: {
      get: () => editHabit,
    },
  });
  let habitMonth = null;
  function habitMonthInfo(month) {
    const date = new Date(month + "-01T12:00:00");
    const year = date.getFullYear();
    const number = date.getMonth();
    return {
      key: month,
      title: date.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      }),
      days: new Date(year, number + 1, 0).getDate(),
      previous: ctx.dateKey(new Date(year, number - 1, 1, 12)).slice(0, 7),
      next: ctx.dateKey(new Date(year, number + 1, 1, 12)).slice(0, 7),
    };
  }
  function visibleHabits() {
    const month = ctx.habitMonth ?? ctx.dateKey(Date.now()).slice(0, 7);
    return ctx.state.habitMonths?.[month] ?? [];
  }
  function habitCheckCount(habit, month) {
    const days = ctx.habitMonthInfo(month).days;
    return Object.entries(habit.checked ?? {}).filter(
      ([date, checked]) =>
        checked &&
        date.startsWith(month + "-") &&
        Number(date.slice(-2)) >= 1 &&
        Number(date.slice(-2)) <= days,
    ).length;
  }
  function habitTotal(month) {
    return ctx
      .visibleHabits()
      .reduce((total, habit) => total + ctx.habitCheckCount(habit, month), 0);
  }
  function editHabit(existing) {
    const month = ctx.habitMonth ?? ctx.dateKey(Date.now()).slice(0, 7);
    ctx.openDialog(
      existing ? "Rename habit" : "Add a habit",
      <>
        <p className={"muted small"}>{ctx.habitMonthInfo(month).title}</p>
        {"\n      "}
        <label>
          {"Habit name"}
          <input
            name={"habit"}
            maxLength={"80"}
            defaultValue={existing?.name}
            placeholder={"For example, read for 15 minutes"}
            required={true}
            autoFocus={true}
          />
        </label>
      </>,
      existing ? "Save habit" : "Add habit",
      (data) => {
        const name = data.get("habit").trim();
        const habits = ctx.state.habitMonths?.[month] ?? [];
        if (
          !name ||
          habits.some(
            (habit) =>
              habit.id !== existing?.id &&
              habit.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
          )
        ) {
          ctx.notify("Enter a unique habit name for this month.");
          return false;
        }
        if (existing) {
          const rows = Object.values(ctx.state.habitMonths ?? {});
          const normalized = name.toLocaleLowerCase();
          if (
            rows.some(
              (monthRows) =>
                monthRows.some(
                  (row) => row.identityId === existing.identityId,
                ) &&
                monthRows.some(
                  (row) =>
                    row.identityId !== existing.identityId &&
                    row.name.toLocaleLowerCase() === normalized,
                ),
            )
          ) {
            ctx.notify(
              "This name is already used by another habit in its history.",
            );
            return false;
          }
          for (const row of rows.flat()) {
            if (row.identityId === existing.identityId) row.name = name;
          }
        } else {
          ctx.state.habitMonths ??= {};
          ctx.state.habitMonths[month] ??= [];
          ctx.state.habitMonths[month].push({
            id: ctx.id(),
            identityId: ctx.id(),
            name,
            checked: {},
            xpStart: ctx.habitXPStart(month),
          });
        }
        return true;
      },
    );
  }
  ctx.lifecycle.listen(ctx.boardView, "click", (event) => {
    const control = event.target.closest("[data-habit-action]");
    if (!control) return;
    const action = control.dataset.habitAction;
    if (action === "heatmap" || action === "table") {
      const current = ctx.state.settings.habitView ?? "heatmap";
      if (action === current) return;
      const outgoing = ctx.boardView.querySelector(
        ".habit-view-body:not(.task-view-outgoing)",
      );
      ctx.state.settings.habitView = action;
      ctx.save();
      ctx.render();
      ctx.boardView.querySelector(`[data-habit-action="${action}"]`)?.focus({
        preventScroll: true,
      });
      ctx.swipeViews(
        outgoing,
        ctx.boardView.querySelector(".habit-view-window"),
        action === "table" ? 1 : -1,
      );
      return;
    }
    const info = ctx.habitMonthInfo(
      ctx.habitMonth ?? ctx.dateKey(Date.now()).slice(0, 7),
    );
    const habit = ctx
      .visibleHabits()
      .find((item) => item.id === control.dataset.habitId);
    if (action === "add") return ctx.editHabit();
    if (action === "rename" && habit) return ctx.editHabit(habit);
    if (action === "remove" && habit) {
      return ctx.openDialog(
        "Remove this habit?",
        <>
          <p>
            {"Remove "}
            <strong>{habit.name}</strong>
            {" and its checkmarks from "}
            {info.title}
            {"?"}
          </p>
          <p className={"muted small"}>
            {
              "Today\u2019s habit award is reversed. Earlier XP entries and focus history stay unchanged."
            }
          </p>
        </>,
        "Remove habit",
        () => {
          ctx.removeHabitTodayXP(ctx.state, info.key, habit.id);
          ctx.state.habitMonths[info.key] = ctx.state.habitMonths[
            info.key
          ].filter((item) => item.id !== habit.id);
          return true;
        },
      );
    }
    if (action === "copy") {
      const previous = ctx.state.habitMonths?.[info.previous] ?? [];
      ctx.state.habitMonths ??= {};
      const current = (ctx.state.habitMonths[info.key] ??= []);
      const existing = new Set(
        current.map((item) => item.name.toLocaleLowerCase()),
      );
      const additions = previous.filter(
        (item) =>
          !current.some((row) => row.identityId === item.identityId) &&
          !existing.has(item.name.toLocaleLowerCase()),
      );
      current.push(
        ...additions.map((item) => ({
          id: ctx.id(),
          identityId: item.identityId,
          name: item.name,
          checked: {},
          xpStart: ctx.habitXPStart(info.key),
        })),
      );
      ctx.save();
      ctx.notify(
        additions.length
          ? "Habits copied with empty checkmarks."
          : "These habits are already in this month.",
      );
      ctx.render();
      return;
    }
    if (action === "previous") ctx.habitMonth = info.previous;
    if (action === "next") ctx.habitMonth = info.next;
    if (action === "current")
      ctx.habitMonth = ctx.dateKey(Date.now()).slice(0, 7);
    ctx.render();
  });
  ctx.lifecycle.listen(ctx.boardView, "change", (event) => {
    if (event.target.id === "habit-month-picker") {
      if (
        !event.target.validity.valid ||
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)
      )
        return;
      ctx.habitMonth = event.target.value;
      ctx.render();
      document.querySelector("#habit-month-picker").focus();
      return;
    }
    const key = event.target.dataset.habitCheck;
    if (!key) return;
    const month = ctx.habitMonth ?? ctx.dateKey(Date.now()).slice(0, 7);
    const habit = ctx.visibleHabits().find((item) => item.id === key);
    const day = event.target.dataset.day;
    if (!habit || !day.startsWith(month + "-")) return;
    const before = ctx.xpTotal(ctx.state);
    if (!ctx.setHabitCheck(ctx.state, month, key, day, event.target.checked)) {
      event.target.checked = Boolean(habit.checked?.[day]);
      return;
    }
    const difference = ctx.xpTotal(ctx.state) - before;
    ctx.save();
    ctx.notify(
      "Habit updated" +
        (difference
          ? " · " + (difference > 0 ? "+" : "") + difference + " XP"
          : ""),
    );
    event.target
      .closest("[data-habit-row]")
      .querySelector(".habit-row-total").textContent =
      ctx.state.settings.habitView === "table"
        ? ctx.habitCheckCount(habit, month) +
          " / " +
          ctx.habitMonthInfo(month).days
        : "Check-ins: " + ctx.habitCheckCount(habit, month);
    document.querySelector("#habit-month-summary").textContent =
      ctx.visibleHabits().length +
      " habits · " +
      ctx.habitTotal(month) +
      " check-ins";
  });
}
