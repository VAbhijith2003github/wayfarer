import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestListView(props) {
  const ctx = useWorkspace();
  const { quests, todayIds, now } = props;
  if (!quests.length)
    return (
      <>
        <div className={"card quest-view-empty"}>
          <h3>{"No matching quests"}</h3>
          <p className={"muted"}>
            {"Add a task or adjust your filters to begin."}
          </p>
          <button type={"button"} data-action={"new"}>
            {"\uFF0B Add task"}
          </button>
        </div>
      </>
    );
  const sorted = [...quests].sort(
    (a, b) =>
      Number(Boolean(a.completed)) - Number(Boolean(b.completed)) ||
      (ctx.questDisplayDate(ctx.state, a) || "9999").localeCompare(
        ctx.questDisplayDate(ctx.state, b) || "9999",
      ) ||
      a.title.localeCompare(b.title),
  );
  return (
    <>
      <section className={"card quest-list-panel"}>
        <div className={"quest-list-scroll"}>
          <table className={"quest-list-table"}>
            <caption className={"visually-hidden"}>
              {"All matching tasks"}
            </caption>
            <thead>
              <tr>
                <th scope={"col"}>{"Task"}</th>
                <th scope={"col"}>{"Status"}</th>
                <th scope={"col"}>{"Date"}</th>
                <th scope={"col"}>{"Focus / target"}</th>
                <th scope={"col"}>{"Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {"\n    "}
              {sorted.map((q, rowIndex) => (
                <React.Fragment key={q?.id ?? q?.key ?? rowIndex}>
                  {
                    <>
                      <tr data-task-entry={q.id}>
                        <td>
                          <button
                            type={"button"}
                            className={"quest-list-title"}
                            data-action={"quest-details"}
                            data-id={q.id}
                          >
                            {q.title}
                          </button>
                          <span className={"small muted"}>
                            {ctx.byId(ctx.state.projects, q.project)?.name ??
                              "Unassigned"}{" "}
                            {ctx.recurringTaskBadge(q)}
                          </span>
                        </td>
                        <td>{ctx.questStatusBadge(q, todayIds)}</td>
                        {"\n    "}
                        <td>
                          <button
                            type={"button"}
                            className={"quest-date-link"}
                            data-action={"quest-details"}
                            data-id={q.id}
                            aria-label={"Edit date for " + q.title}
                          >
                            {ctx.questDisplayDate(ctx.state, q) || "Set date"}
                          </button>
                        </td>
                        <td className={"mono small"}>
                          {ctx.safeMinutes(ctx.activeFocus(ctx.state, q, now))}
                          {" / "}
                          {q.target}
                          {" min"}
                        </td>
                        {"\n    "}
                        <td>
                          <div className={"actions"}>
                            {ctx.button("quest-details", "Details", q.id)}
                            {q.completed
                              ? ctx.button("delete-completion", "Delete", q.id)
                              : [
                                  ctx.button("focus", "Focus", q.id),
                                  ctx.button("complete", "Mark done", q.id),
                                ]}
                          </div>
                        </td>
                      </tr>
                    </>
                  }
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
