import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestUnscheduled(props) {
  const ctx = useWorkspace();
  const { quests, todayIds } = props;
  return (
    <>
      <section className={"card quest-unscheduled"}>
        <div className={"row between"}>
          <div>
            <span className={"eyebrow"}>{"Without a date"}</span>
            <h3>
              {"Unscheduled "}
              <span className={"muted small"}>{quests.length}</span>
            </h3>
          </div>
          <button type={"button"} data-qv-add={""}>
            {"\uFF0B Add task"}
          </button>
        </div>
        {"\n    "}
        {quests.length ? (
          <>
            <div className={"quest-unscheduled-items"}>
              {quests.map((q, rowIndex) => (
                <React.Fragment key={q?.id ?? q?.key ?? rowIndex}>
                  {
                    <>
                      <button
                        type={"button"}
                        data-action={"quest-details"}
                        data-id={q.id}
                      >
                        {q.title}
                        {ctx.questStatusBadge(q, todayIds)}
                      </button>
                    </>
                  }
                </React.Fragment>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className={"muted small"}>
              {"Every matching quest has a date."}
            </p>
          </>
        )}
      </section>
    </>
  );
}
