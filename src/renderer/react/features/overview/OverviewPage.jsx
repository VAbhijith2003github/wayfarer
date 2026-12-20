import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
import { TodayTimeline } from "./TodayTimeline";
export function OverviewPage(props) {
  const ctx = useWorkspace();
  const { day, today, now } = props;
  const committedIds = today.map((task) => task.id);
  const plan = ctx.overviewPlanTasks(day.key, today);
  const next =
    plan.find((task) => task.id === ctx.chosen && !task.completed) ??
    plan.find((task) => !task.completed) ??
    ctx.state.quests.find(
      (task) =>
        !task.completed &&
        !task.deletedAt &&
        !task.archivedAt &&
        !task.recurrenceHidden &&
        (!task.recurrenceId || task.plannedDate <= day.key),
    );
  const { focused, completed } = ctx.dayStats(ctx.dateKey(now));
  const pending = plan.filter((task) => !task.completed);
  const month = ctx.dateKey(now).slice(0, 7);
  const habits = ctx.state.habitMonths?.[month] ?? [];
  const checked = habits.filter(
    (habit) => habit.checked?.[ctx.dateKey(now)],
  ).length;
  return (
    <>
      <div className={"overview-first-screen"}>
        <header className={"page-title overview-heading"}>
          {"\n    "}
          <span className={"eyebrow"}>{ctx.dayLabel(day.key)}</span>
          <h1>{"Today"}</h1>
          {"\n  "}
        </header>
        {"\n    "}
        <div className={"overview-work overview-bento"}>
          {"\n      "}
          <section className={"overview-focus"}>{ctx.timerCard(next)}</section>
          {"\n      "}
          <article className={"card overview-stat overview-completed"}>
            {"\n        "}
            <span className={"eyebrow"}>{"Completed today"}</span>
            <strong>{completed.length}</strong>
            {"\n        "}
            <span className={"muted small"}>{"Tasks finished"}</span>
            {"\n      "}
          </article>
          {"\n      "}
          <section className={"overview-rank"}>{ctx.tierPanel()}</section>
          {"\n      "}
          <article className={"card overview-plan"}>
            {"\n        "}
            <div className={"row between"}>
              <div>
                <span className={"eyebrow"}>{"Today's plan"}</span>
                {"\n          "}
                <h2>
                  {pending.length
                    ? pending.length +
                      (pending.length === 1
                        ? " task remaining"
                        : " tasks remaining")
                    : "Plan your day"}
                </h2>
              </div>
              {"\n          "}
              {ctx.button("goto-quests", "View tasks")}
            </div>
            {"\n        "}
            {ctx.questList(
              plan,
              committedIds,
              now,
              "Add a task to Today to start planning.",
              true,
              true,
            )}
            {"\n      "}
          </article>
          {"\n      "}
          <article className={"card overview-stat overview-logged"}>
            {"\n        "}
            <span className={"eyebrow"}>{"Focus today"}</span>
            <strong>{ctx.safeMinutes(focused)}</strong>
            {"\n        "}
            <span className={"muted small"}>{"Logged focus time"}</span>
            {"\n      "}
          </article>
          {"\n      "}
          <article className={"card overview-stat overview-habits"}>
            {"\n        "}
            <span className={"eyebrow"}>{"Habits today"}</span>
            <strong>
              {checked}
              <small>
                {" / "}
                {habits.length}
              </small>
            </strong>
            {"\n        "}
            <span className={"muted small"}>{"Daily check-ins"}</span>
            {"\n      "}
          </article>
          {"\n    "}
        </div>
        {"\n    "}
      </div>
      {"\n    "}
      {ctx.dashboardInsights(now, "overview")}
      <TodayTimeline date={day.key} now={now} />
      {"\n    "}
      {ctx.personalPerformance(now)}
      {"\n    "}
      {ctx.dashboardProjects(today, now)}
    </>
  );
}
