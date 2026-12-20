import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function DashboardInsights(props) {
  const ctx = useWorkspace();
  const { now, scope = "all" } = props;
  const range = scope === "reports" ? ctx.selectedReportRange(now) : null;
  const today = range?.through ?? ctx.dateKey(now);
  const from = range?.from ?? ctx.metricDate(today, -29);
  const pledge = ctx.pledgeProgress(now, range);
  const habits = ctx.habitPerformance(today, range?.from, ctx.dateKey(now));
  const period = range ? from + " – " + today : "Last 30 days";
  const selected = habits.filter(
    (habit) =>
      !ctx.performanceFilters.habit ||
      habit.key === ctx.performanceFilters.habit,
  );
  const sum = (field) =>
    selected.reduce((total, habit) => total + habit[field], 0);
  const runs = sum("runs");
  const taskRate = ctx.followThrough(
    from,
    now,
    range?.project ?? ctx.performanceFilters.project,
    today,
  );
  const focus = ctx.focusReport(
    ctx.state.sessions,
    ctx.state.quests,
    from,
    today,
    range?.project ?? "",
    true,
  ) ?? {
    tasks: [],
    total: 0,
  };
  const plan = pledge.current;
  const target = plan?.minutes
    ? plan.minutes + " min " + (plan.weekdaysOnly ? "on weekdays" : "daily")
    : "No active pledge";
  const pledgeCard = (
    <>
      <article className={"card stack"}>
        {"\n      "}
        <div className={"row between"}>
          <h2>{"Focus pledge"}</h2>
          {scope === "overview" && (
            <span className="pledge-help">
              <span tabIndex={0} aria-label="How focus pledge works" aria-describedby="pledge-help-text" onMouseDown={(event) => event.preventDefault()}>ⓘ</span>
              <span id="pledge-help-text" role="tooltip">Each day counts up to its target. Breaks and rest days are excluded.</span>
            </span>
          )}
          {ctx.button(
            "focus-pledge",
            plan?.minutes ? "Edit pledge" : "Set pledge",
          )}
        </div>
        {"\n      "}
        <p className={"muted small pledge-target"}>{target}</p>
        {"\n      "}
        {range ? (
          <>
            <p className={"muted small"}>
              {"All projects \xB7 "}
              {period}
            </p>
          </>
        ) : (
          ctx.performanceSelect("pledge", "Period", [
            ["today", "Today"],
            ["month", "This month"],
            ["overall", "Overall"],
          ])
        )}
        {"\n      "}
        {ctx.insightGauge(pledge.fulfilled, pledge.pledged, "Fulfilled")}
        {"\n      "}
        <p className={"muted small pledge-summary"}>
          {pledge.pledged
            ? ctx.durationLabel(pledge.fulfilled) +
              " of " +
              ctx.durationLabel(pledge.pledged) +
              " pledged"
            : "No focus time pledged for this period."}
        </p>
        {"\n      "}
        {scope !== "overview" && <p className={"muted small"}>
          {"Each day counts up to its target. Breaks and rest days are excluded."}
        </p>}
        {"\n    "}
      </article>
      {"\n"}
    </>
  );
  const reviewCards = (
    <>
      {"    "}
      <article className={"card stack"}>
        {"\n      "}
        <h2>{"Habit consistency"}</h2>
        {range ? (
          <>
            <p className={"muted small"}>
              {"All projects \xB7 "}
              {period}
            </p>
          </>
        ) : (
          ""
        )}
        {"\n      "}
        {ctx.performanceSelect("habit", "Habit", [
          ["", "All habits"],
          ...habits.map((habit) => [habit.key, habit.name]),
        ])}
        {"\n      "}
        <dl className={"insight-stats"}>
          {"\n        "}
          <div>
            <dt>{"Days kept"}</dt>
            <dd>{ctx.percent(sum("kept"), sum("eligible"))}</dd>
          </div>
          {"\n        "}
          <div>
            <dt>{"Average streak"}</dt>
            <dd>
              {runs ? (sum("totalRunDays") / runs).toFixed(1) + " days" : "—"}
            </dd>
          </div>
          {"\n      "}
        </dl>
        {"\n      "}
        <p className={"muted small"}>
          {sum("kept")}
          {" of "}
          {sum("eligible")}
          {" eligible check-ins across finished days."}
        </p>
        {"\n      "}
        <h3>{"Current streaks"}</h3>
        {"\n      "}
        {selected.length ? (
          <>
            <ul className={"habit-streak-list"}>
              {selected.map((habit, rowIndex) => (
                <React.Fragment key={habit?.id ?? habit?.key ?? rowIndex}>
                  {
                    <>
                      <li>
                        <span>{habit.name}</span>
                        <strong>
                          {habit.current}
                          {"d"}
                        </strong>
                      </li>
                    </>
                  }
                </React.Fragment>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className={"muted"}>{"Add a habit to see its streak."}</p>
          </>
        )}
        {"\n    "}
      </article>
      {"\n    "}
      <article className={"card stack"}>
        {"\n      "}
        <div>
          <span className={"eyebrow"}>{period}</span>
          <h2>{"Task follow-through"}</h2>
        </div>
        {"\n      "}
        {range
          ? ""
          : ctx.performanceSelect("project", "Project", [
              ["", "All projects"],
              ...ctx.state.projects.map((project) => [
                project.id,
                project.name,
              ]),
            ])}
        {"\n      "}
        {ctx.insightGauge(taskRate.finished, taskRate.committed, "On time")}
        {"\n      "}
        {taskRate.committed ? (
          <>
            <div className={"follow-through-breakdown"}>
              {"\n        "}
              <div>
                <span>{"On time"}</span>
                <strong>{taskRate.finished}</strong>
              </div>
              {"\n        "}
              <div>
                <span>{"Missed cutoff"}</span>
                <strong>{taskRate.committed - taskRate.finished}</strong>
              </div>
              {"\n      "}
            </div>
          </>
        ) : (
          ""
        )}
        {"\n      "}
        <p className={"muted small"}>
          {taskRate.committed
            ? taskRate.finished +
              " of " +
              taskRate.committed +
              " commitments finished by cutoff"
            : "No commitments with a passed cutoff in this period."}
        </p>
        {"\n    "}
      </article>
      {"\n    "}
      <article className={"card stack"}>
        {"\n      "}
        <div>
          <span className={"eyebrow"}>{period}</span>
          <h2>{"Focus by project"}</h2>
        </div>
        {"\n      "}
        {ctx.projectFocusChart(focus)}
        {"\n    "}
      </article>
      {"\n"}
    </>
  );
  return (
    <>
      <section
        className={
          "dashboard-insights " +
          (scope === "overview" ? "overview-pledge" : "")
        }
        aria-label={"Performance insights"}
      >
        {"\n    "}
        {pledgeCard}
        {"\n    "}
        {scope === "overview" ? "" : reviewCards}
        {"\n  "}
      </section>
    </>
  );
}
