import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function DashboardProjects(props) {
  const ctx = useWorkspace();
  const { today, now } = props;
  const groups = new Map(ctx.state.projects.map((project) => [project.id, []]));
  const unassigned = [];
  const projectByTask = new Map(
    ctx.state.quests.map((task) => [task.id, task.project]),
  );
  const focusByProject = new Map();
  for (const session of ctx.state.sessions) {
    if (session.mode !== "focus") continue;
    const project = Object.hasOwn(session, "project")
      ? session.project
      : projectByTask.get(session.quest);
    const key = groups.has(project) ? project : null;
    focusByProject.set(key, (focusByProject.get(key) ?? 0) + session.duration);
  }
  for (const task of ctx.state.quests) {
    if (!task.deletedAt && !task.archivedAt && !task.recurrenceHidden) {
      (groups.get(task.project) ?? unassigned).push(task);
    }
  }
  const todayIds = today.map((task) => task.id);
  const projectList = (name, tasks, project) => {
    const visible = ctx.collapseRecurringTasks(
      tasks,
      ctx.dayInfo(ctx.state, now).key,
      todayIds,
      ctx.state.timer?.quest,
    );
    const ordered = visible.sort(
      (a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed)),
    );
    const completed = visible.filter((task) => task.completed).length;
    return (
      <>
        <section className={"project-group"}>
          {"\n      "}
          <div className={"row between project-group-heading"}>
            {"\n        "}
            <div>
              <div className={"project-heading-line"}>
                <h3>{name}</h3>
                {project?.pinned ? (
                  <>
                    <span className={"muted small"}>{"Pinned"}</span>
                  </>
                ) : (
                  ""
                )}
                {"\n          "}
                <span className={"project-focus-total"}>
                  {ctx.durationLabel(
                    focusByProject.get(project?.id ?? null) ?? 0,
                  )}
                  {" focus"}
                </span>
              </div>
              <span className={"muted small"}>
                {visible.length - completed}
                {" open \xB7 "}
                {completed}
                {" completed"}
              </span>
            </div>
            {"\n        "}
            {project ? (
              <>
                <div className={"actions"}>
                  {ctx.button(
                    "project-pin",
                    project.pinned ? "Unpin" : "Pin",
                    project.id,
                  )}
                  {ctx.button("project-edit", "Rename", project.id)}
                  {ctx.button("project-task", "Add task", project.id)}
                </div>
              </>
            ) : (
              ""
            )}
            {"\n      "}
          </div>
          {"\n      "}
          {ordered.length ? (
            <>
              <div className={"project-tasks"}>
                {ctx.questList(ordered, todayIds, now, "", true, true)}
              </div>
            </>
          ) : (
            <>
              <p className={"muted small"}>{"No tasks in this project yet."}</p>
            </>
          )}
          {"\n    "}
        </section>
      </>
    );
  };
  return (
    <>
      <section
        className={"card stack dashboard-projects"}
        aria-labelledby={"projects-heading"}
      >
        {"\n    "}
        <div className={"row between"}>
          <div>
            <span className={"eyebrow"}>{"Organize your work"}</span>
            <h2 id={"projects-heading"}>{"Projects"}</h2>
          </div>
          {"\n      "}
          {ctx.button("project-edit", "Add project", "", true)}
        </div>
        {"\n    "}
        {ctx.state.projects.length ? (
          [...ctx.state.projects]
            .sort(
              (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)),
            )
            .map((project) =>
              projectList(project.name, groups.get(project.id), project),
            )
        ) : (
          <>
            <p className={"muted"}>
              {
                "Add a project to group related tasks. Use task details to assign existing tasks."
              }
            </p>
          </>
        )}
        {"\n    "}
        {unassigned.length ? projectList("Unassigned tasks", unassigned) : ""}
        {"\n  "}
      </section>
    </>
  );
}
