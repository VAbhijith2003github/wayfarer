import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function History(props) {
  const ctx = useWorkspace();
  const {} = props;
  const { from, through, project } = ctx.selectedReportRange();
  const first = +ctx.dayStart(from),
    last = +ctx.dayStart(ctx.metricDate(through, 1));
  const projectByTask = new Map(
    ctx.state.quests.map((task) => [task.id, task.project]),
  );
  const xp = ctx.state.ledger
    .filter(
      (entry) =>
        entry.at >= first &&
        entry.at < last &&
        (!project ||
          (entry.project ?? projectByTask.get(entry.questId)) === project),
    )
    .sort((a, b) => b.at - a.at);
  const sessions = ctx.state.sessions
    .filter(
      (session) =>
        from <= through &&
        session.start < last &&
        session.start + session.duration > first &&
        (!project ||
          (Object.hasOwn(session, "project")
            ? session.project
            : projectByTask.get(session.quest)) === project),
    )
    .sort((a, b) => b.start - a.start);
  const tasks = new Map(ctx.state.quests.map((task) => [task.id, task.title]));
  return [
    ctx.historySection(
      "xp",
      "XP history",
      xp,
      (entry) => (
        <>
          {"\n    "}
          <div>
            <span className={"history-label"} title={entry.label}>
              {entry.label}
            </span>
            <div className={"muted small"}>{ctx.dueLabel(entry.at)}</div>
          </div>
          {"\n    "}
          <strong className={entry.amount < 0 ? "bad" : "gold"}>
            {entry.amount > 0 ? "+" : ""}
            {entry.amount}
            {" XP"}
          </strong>
        </>
      ),
      "Completed tasks and habit check-ins will appear here.",
    ),
    ctx.historySection(
      "sessions",
      "Recent sessions",
      sessions,
      (session) => {
        const title =
          session.mode === "rest"
            ? "Break"
            : (tasks.get(session.quest) ?? "Archived task");
        return (
          <>
            <div>
              <span className={"report-task-name history-label"} title={title}>
                {title}
              </span>
              {"\n      "}
              <div className={"muted small"}>{ctx.dueLabel(session.start)}</div>
            </div>
            {"\n      "}
            <span className={"report-task-duration"}>
              {ctx.safeMinutes(session.duration)}
            </span>
          </>
        );
      },
      "Your focus sessions will appear here.",
    ),
  ];
}
