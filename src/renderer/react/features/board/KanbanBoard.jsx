import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function KanbanBoard(props) {
  const ctx = useWorkspace();
  const { todayIds, day, now } = props;
  const selection = ctx.boardSelection(todayIds, day.key);
  return (
    <>
      <div className={"kanban"}>
        {ctx.columns.map(([key, label, description], rowIndex) => {
          const quests = ctx.orderedKanbanTasks(selection, todayIds, key);
          const limit = ctx.kanbanLimits.get(key) ?? ctx.kanbanBatchSize;
          const remaining = quests.length - limit;
          return (
            <React.Fragment key={key}>
              {
                <>
                  <section
                    className={"kanban-column card"}
                    data-column={key}
                    aria-label={label}
                  >
                    {"\n        "}
                    <div className={"row between"}>
                      <h2>{label}</h2>
                      <span className={"kanban-count"}>{quests.length}</span>
                    </div>
                    {"\n        "}
                    <p className={"muted small"}>{description}</p>
                    {"\n        "}
                    <div className={"kanban-cards"}>
                      {quests.slice(0, limit).map((quest, rowIndex) => (
                        <React.Fragment
                          key={quest?.id ?? quest?.key ?? rowIndex}
                        >
                          {
                            <>
                              <div
                                className={
                                  "kanban-card " +
                                  (ctx.isFocusLocked(ctx.state, quest)
                                    ? "focus-locked"
                                    : "")
                                }
                                data-quest={quest.id}
                              >
                                {"\n          "}
                                {ctx.isFocusLocked(ctx.state, quest) ? (
                                  <>
                                    <div className={"focus-lock"}>
                                      {ctx.state.timer.started === null
                                        ? "Session paused"
                                        : "Focusing"}
                                      {" \xB7 locked"}
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div
                                      className={"kanban-drag-handle"}
                                      aria-hidden={"true"}
                                    >
                                      {"\u283F"}
                                    </div>
                                  </>
                                )}
                                {"\n          "}
                                {ctx.questRow(
                                  quest,
                                  todayIds,
                                  now,
                                  true,
                                  true,
                                  true,
                                )}
                              </div>
                            </>
                          }
                        </React.Fragment>
                      ))}
                      {"\n          "}
                      {key === "done" ? (
                        quests.length ? (
                          ""
                        ) : (
                          <>
                            <p className={"muted small kanban-empty"}>
                              {"Finished tasks appear here"}
                            </p>
                          </>
                        )
                      ) : (
                        <>
                          <button
                            type={"button"}
                            className={"kanban-add"}
                            data-action={"new"}
                            data-id={key}
                          >
                            <span aria-hidden={"true"}>{"\uFF0B"}</span>
                            {" Add task"}
                          </button>
                        </>
                      )}
                      {"\n          "}
                      {remaining > 0 ? (
                        <>
                          <button
                            type={"button"}
                            className={"kanban-more"}
                            data-kanban-more={key}
                          >
                            {"\n            "}
                            <span>
                              {"Show "}
                              {Math.min(remaining, ctx.kanbanBatchSize)}
                              {" more"}
                            </span>
                            <span className={"muted"}>
                              {limit}
                              {" / "}
                              {quests.length}
                            </span>
                            {"\n          "}
                          </button>
                        </>
                      ) : (
                        ""
                      )}
                      {"\n          "}
                      {Math.min(limit, quests.length) > ctx.kanbanBatchSize ? (
                        <>
                          <button
                            type={"button"}
                            className={"kanban-more"}
                            data-kanban-less={key}
                          >
                            {"Show less"}
                          </button>
                        </>
                      ) : (
                        ""
                      )}
                      {"\n        "}
                    </div>
                  </section>
                </>
              }
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
}
