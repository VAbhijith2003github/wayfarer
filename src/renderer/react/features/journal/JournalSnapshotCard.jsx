import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function JournalSnapshotCard(props) {
  const ctx = useWorkspace();
  const { block } = props;
  const snapshot = block.snapshot;
  if (!snapshot)
    return (
      <>
        <p>{block.text}</p>
      </>
    );
  const projects = Array.isArray(snapshot.projects) ? snapshot.projects : [];
  const invalidTime = (project) =>
    typeof project?.time !== "string" || /NaN|Infinity/.test(project.time);
  const repairTimes = projects.some(invalidTime);
  const totals = new Map();
  if (repairTimes) {
    const report = ctx.focusReport(ctx.state.sessions, ctx.state.quests, snapshot.date, snapshot.date);
    for (const task of report?.tasks ?? []) {
      if (!Number.isFinite(task.duration)) continue;
      const name = ctx.byId(ctx.state.projects, task.project)?.name ?? "Unassigned";
      totals.set(name, (totals.get(name) ?? 0) + task.duration);
    }
  }
  const displayedProjects = projects.map((project) => invalidTime(project)
    ? { ...project, time: totals.has(project?.name) ? ctx.durationLabel(totals.get(project.name)) : "Time unavailable" }
    : project);
  const tasks = Array.isArray(snapshot.taskList) ? snapshot.taskList : [];
  return (
    <>
      <section className={"journal-snapshot-card"} aria-label={"Day snapshot"}>
        {"\n    "}
        <span className={"eyebrow"}>{snapshot.date}</span>
        <h3>{"Day snapshot"}</h3>
        <span className={"muted small"}>{"Captured when inserted"}</span>
        {"\n    "}
        <dl>
          <div>
            <dt>{"Focus"}</dt>
            <dd>{snapshot.focus}</dd>
          </div>
          {"\n      "}
          {snapshot.pledge === undefined ? (
            ""
          ) : (
            <>
              <div>
                <dt>{"Focus pledge"}</dt>
                <dd>{snapshot.pledge}</dd>
              </div>
            </>
          )}
          {"\n      "}
          <div>
            <dt>{"Tasks done"}</dt>
            <dd>
              {snapshot.completed}
              {" / "}
              {snapshot.tasks}
            </dd>
          </div>
          {"\n      "}
          <div>
            <dt>{"Habit check-ins"}</dt>
            <dd>{snapshot.habits}</dd>
          </div>
        </dl>
        {"\n    "}
        {projects.length ? (
          <>
            <h4>{"Projects worked on"}</h4>
            <ul>
              {displayedProjects.map((project, rowIndex) => (
                <React.Fragment key={project?.id ?? project?.key ?? rowIndex}>
                  {
                    <>
                      <li>
                        {project?.name}{" "}
                        <span className={"muted"}>
                          {"\xB7 "}
                          {project?.time}
                        </span>
                      </li>
                    </>
                  }
                </React.Fragment>
              ))}
            </ul>
            {repairTimes && <p className="muted small">Project times shown from recorded focus history where available.</p>}
          </>
        ) : (
          ""
        )}
        {"\n    "}
        {tasks.length ? (
          <>
            <h4>{"Tasks"}</h4>
            <ul>
              {tasks.map((task, rowIndex) => (
                <React.Fragment key={task?.id ?? task?.key ?? rowIndex}>
                  {
                    <>
                      <li>
                        {task?.done ? "Done" : "Unfinished"}
                        {" \xB7 "}
                        {task?.name}
                      </li>
                    </>
                  }
                </React.Fragment>
              ))}
            </ul>
          </>
        ) : (
          ""
        )}
        {"\n    "}
        <p className={"muted small"}>{block.text}</p>
        {"\n  "}
      </section>
    </>
  );
}
