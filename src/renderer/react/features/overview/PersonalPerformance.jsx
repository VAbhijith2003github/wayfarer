import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function PersonalPerformance(props) {
  const ctx = useWorkspace();
  const { now } = props;
  const through = ctx.dateKey(now);
  const from = ctx.dateKey(ctx.advanceDay(ctx.dayStart(through), -6));
  const start = +ctx.dayStart(from);
  const inRange = (time) => time >= start && time <= now;
  const focus = ctx.focusReport(
    ctx.state.sessions,
    ctx.state.quests,
    from,
    through,
  );
  const completed = ctx.state.quests.filter(
    (task) => !task.deletedAt && inRange(task.completed),
  ).length;
  const checkIns = Object.values(ctx.state.habitMonths ?? {})
    .flat()
    .reduce(
      (count, habit) =>
        count +
        Object.entries(habit.checked ?? {}).filter(
          ([date, checked]) => checked && date >= from && date <= through,
        ).length,
      0,
    );
  const xp = ctx.state.ledger.filter((entry) => inRange(entry.at));
  const earned = xp.reduce((sum, entry) => sum + Math.max(0, entry.amount), 0);
  const deducted = xp.reduce(
    (sum, entry) => sum + Math.max(0, -entry.amount),
    0,
  );
  const net = earned - deducted;
  const metrics = [
    [
      "Focus time",
      ctx.durationLabel(focus.total),
      focus.intervals + " logged intervals",
    ],
    ["Tasks finished", completed, "Completed in this period"],
    ["Habit check-ins", checkIns, "Recorded checkmarks"],
    [
      "Net XP activity",
      (net > 0 ? "+" : "") + net,
      earned + " earned · " + deducted + " deducted",
    ],
  ];
  return (
    <>
      <section
        className={"card stack personal-performance"}
        aria-labelledby={"performance-heading"}
      >
        {"\n    "}
        <div className={"row between performance-heading"}>
          <div>
            <span className={"eyebrow"}>{"Last 7 days"}</span>
            {"\n      "}
            <h2 id={"performance-heading"}>{"Personal performance"}</h2>
          </div>
          {"\n      "}
          <span className={"performance-period"}>
            {from}
            {" to "}
            {through}
          </span>
        </div>
        {"\n    "}
        <dl className={"performance-metrics"}>
          {metrics.map(([label, value, detail], rowIndex) => (
            <React.Fragment key={label}>
              {
                <>
                  {"\n      "}
                  <div>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                    <small className={"muted"}>{detail}</small>
                  </div>
                </>
              }
            </React.Fragment>
          ))}
        </dl>
        {"\n    "}
        <div className={"performance-trend"}>
          <h3>{"Daily focus time"}</h3>
          {"\n      "}
          {focus.total ? (
            ctx.activityChart(focus)
          ) : (
            <>
              <p className={"muted small"}>
                {"Logged focus sessions will appear here."}
              </p>
            </>
          )}
          {"\n      "}
          <div className={"performance-days"}>
            {focus.buckets.map((bucket, rowIndex) => (
              <React.Fragment key={bucket?.id ?? bucket?.key ?? rowIndex}>
                {
                  <>
                    {"\n        "}
                    <div>
                      <span>
                        {new Date(bucket.start).toLocaleDateString(undefined, {
                          weekday: "short",
                        })}
                      </span>
                      {"\n        "}
                      <strong>{ctx.durationLabel(bucket.duration)}</strong>
                    </div>
                  </>
                }
              </React.Fragment>
            ))}
          </div>
        </div>
        {"\n  "}
      </section>
    </>
  );
}
