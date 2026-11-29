import { SelectField } from "../../components/SelectField";
import React from "react";
import * as Views from "../../features/insights";
export function installInsights(ctx) {
  Object.defineProperties(ctx, {
    performanceFilters: {
      get: () => performanceFilters,
    },
    percent: {
      get: () => percent,
    },
    metricDate: {
      get: () => metricDate,
    },
    focusPledgePlans: {
      get: () => focusPledgePlans,
    },
    focusPledgeTarget: {
      get: () => focusPledgeTarget,
    },
    pledgeProgress: {
      get: () => pledgeProgress,
    },
    habitPerformance: {
      get: () => habitPerformance,
    },
    followThrough: {
      get: () => followThrough,
    },
    performanceSelect: {
      get:
        () =>
        (...args) => (
          <Views.PerformanceSelect
            field={args[0]}
            label={args[1]}
            options={args[2]}
          />
        ),
    },
    projectFocusChart: {
      get:
        () =>
        (...args) => <Views.ProjectFocusChart report={args[0]} />,
    },
    insightGauge: {
      get:
        () =>
        (...args) => (
          <Views.InsightGauge
            done={args[0]}
            total={args[1]}
            caption={args[2]}
          />
        ),
    },
    dashboardInsights: {
      get:
        () =>
        (...args) => <Views.DashboardInsights now={args[0]} scope={args[1]} />,
    },
    editFocusPledge: {
      get: () => editFocusPledge,
    },
  });
  const performanceFilters = {
    pledge: "today",
    habit: "",
    project: "",
  };
  const percent = (done, total) =>
    total ? Math.round((100 * done) / total) + "%" : "—";
  const metricDate = (date, days) =>
    ctx.dateKey(ctx.advanceDay(ctx.dayStart(date), days));
  function focusPledgePlans(through) {
    return (Array.isArray(ctx.state.focusPledges) ? ctx.state.focusPledges : [])
      .filter(
        (plan) =>
          plan &&
          ctx.validQuestDate(plan.from) &&
          plan.from <= through &&
          Number.isInteger(plan.minutes) &&
          plan.minutes >= 0 &&
          plan.minutes <= 1440,
      )
      .sort((a, b) => a.from.localeCompare(b.from));
  }
  function focusPledgeTarget(plan, date) {
    const weekday = ctx.dayStart(date).getDay();
    return plan && (!plan.weekdaysOnly || (weekday !== 0 && weekday !== 6))
      ? plan.minutes * ctx.MINUTE
      : 0;
  }
  function pledgeProgress(now, range) {
    const today =
      range && range.through < ctx.dateKey(now)
        ? range.through
        : ctx.dateKey(now);
    const plans = ctx.focusPledgePlans(today);
    const first = plans[0]?.from ?? today;
    const selectedStart = {
      today,
      month: today.slice(0, 7) + "-01",
      overall: first,
    }[ctx.performanceFilters.pledge];
    const startDate = range?.from ?? selectedStart;
    const from = startDate < first ? first : startDate;
    const focused = new Map();
    for (const session of ctx.state.sessions) {
      if (session.mode !== "focus") continue;
      let start = Math.max(session.start, +ctx.dayStart(from));
      const end = Math.min(
        now,
        +ctx.dayStart(ctx.metricDate(today, 1)),
        session.start + session.duration,
      );
      while (start < end) {
        const key = ctx.dateKey(start);
        const next = Math.min(end, +ctx.dayStart(ctx.metricDate(key, 1)));
        focused.set(key, (focused.get(key) ?? 0) + next - start);
        start = next;
      }
    }
    let pledged = 0;
    let fulfilled = 0;
    let planIndex = 0;
    for (let key = from; key <= today; key = ctx.metricDate(key, 1)) {
      while (plans[planIndex + 1]?.from <= key) planIndex++;
      const target = ctx.focusPledgeTarget(plans[planIndex], key);
      pledged += target;
      fulfilled += Math.min(target, focused.get(key) ?? 0);
    }
    return {
      pledged,
      fulfilled,
      current: plans.at(-1),
    };
  }
  function habitPerformance(today, from = "", actualToday = today) {
    today = today < actualToday ? today : actualToday;
    const groups = new Map();
    for (const [month, habits] of Object.entries(ctx.state.habitMonths ?? {})) {
      const first = month + "-01";
      if (!ctx.validQuestDate(first) || first > today) continue;
      for (const habit of habits) {
        const key = habit.identityId ?? month + ":" + habit.id;
        const group = groups.get(key) ?? {
          name: habit.name,
          days: new Map(),
        };
        const start =
          ctx.validQuestDate(habit.xpStart) && habit.xpStart > first
            ? habit.xpStart
            : first;
        for (
          let day = start;
          day.startsWith(month + "-") && day <= today;
          day = ctx.metricDate(day, 1)
        ) {
          if (day < from) continue;
          group.days.set(
            day,
            Boolean(group.days.get(day) || habit.checked?.[day]),
          );
        }
        groups.set(key, group);
      }
    }
    return [...groups]
      .map(([key, { name, days }]) => {
        let kept = 0,
          eligible = 0,
          current = 0,
          totalRunDays = 0,
          runs = 0;
        let previous = null;
        for (const [day, checked] of [...days].sort(([a], [b]) =>
          a.localeCompare(b),
        )) {
          if (day < actualToday) {
            eligible++;
            if (checked) kept++;
          }
          if (day === actualToday && !checked) continue;
          if (previous && ctx.metricDate(previous, 1) !== day) current = 0;
          previous = day;
          if (checked) {
            if (current === 0) runs++;
            current++;
            totalRunDays++;
          } else current = 0;
        }
        if (previous && previous < ctx.metricDate(today, -1)) current = 0;
        return {
          key,
          name,
          kept,
          eligible,
          current,
          totalRunDays,
          runs,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  function followThrough(from, now, project, through = ctx.dateKey(now)) {
    const tasks = new Map(ctx.state.quests.map((task) => [task.id, task]));
    let committed = 0;
    let finished = 0;
    for (const [date, day] of Object.entries(ctx.state.days)) {
      if (date < from || date > through || day.due > now) continue;
      if (Array.isArray(day.outcomes)) {
        const outcomes = day.outcomes.filter(
          (item) => item && (!project || item.project === project),
        );
        committed += outcomes.length;
        finished += outcomes.filter((item) => item.finished).length;
        continue;
      }
      for (const id of new Set(day.quests)) {
        const task = tasks.get(id);
        if (!task || task.deletedAt || (project && task.project !== project))
          continue;
        committed++;
        if (task.completed && task.completed < day.due) finished++;
      }
    }
    return {
      committed,
      finished,
    };
  }
  function editFocusPledge(now) {
    const current = ctx.pledgeProgress(now).current;
    return ctx.openDialog(
      "Daily focus pledge",
      <>
        <p className={"muted small"}>
          {
            "Changes start today. Set 0 to pause your pledge. Earlier targets stay in your history."
          }
        </p>
        {"\n    "}
        <label>
          {"Focus minutes per day"}
          <input
            type={"number"}
            name={"minutes"}
            min={"0"}
            max={"1440"}
            required={true}
            defaultValue={current?.minutes ?? 60}
            autoFocus={true}
          />
        </label>
        {"\n    "}
        <label>
          {"Schedule"}
          <SelectField name={"schedule"}>
            <option value={"daily"}>{"Every day"}</option>
            <option
              value={"weekdays"}
              {...(current?.weekdaysOnly
                ? {
                    selected: true,
                  }
                : {})}
            >
              {"Weekdays only"}
            </option>
          </SelectField>
        </label>
      </>,
      "Save pledge",
      (data, time) => {
        const minutes = Number(data.get("minutes"));
        if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440)
          return false;
        const from = ctx.dateKey(time);
        const history = Array.isArray(ctx.state.focusPledges)
          ? ctx.state.focusPledges
          : [];
        ctx.state.focusPledges = [
          ...history.filter((plan) => plan?.from !== from),
          {
            from,
            minutes,
            weekdaysOnly: data.get("schedule") === "weekdays",
          },
        ];
        return true;
      },
    );
  }
  ctx.lifecycle.listen(ctx.boardView, "change", (event) => {
    const field = event.target.dataset.performance;
    if (!Object.hasOwn(ctx.performanceFilters, field)) return;
    ctx.performanceFilters[field] = event.target.value;
    ctx.render();
    ctx.boardView.querySelector(`[data-performance="${field}"]`)?.focus();
  });
}
