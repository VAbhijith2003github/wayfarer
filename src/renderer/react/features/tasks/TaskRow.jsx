import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TaskRow(props) {
  const ctx = useWorkspace();
  const {
    quest,
    today,
    now,
    onBoard = false,
    showRecurring = onBoard && ctx.chosenQuestView() === "kanban",
    compact = false,
  } = props;
  const project = ctx.byId(ctx.state.projects, quest.project);
  const committed = today.includes(quest.id);
  const details = compact
    ? ctx.button(
        "quest-details",
        <>
          <svg
            width={"13"}
            height={"13"}
            viewBox={"0 0 16 16"}
            fill={"none"}
            stroke={"currentColor"}
            strokeWidth={"1.25"}
            strokeLinecap={"round"}
            strokeLinejoin={"round"}
            aria-hidden={"true"}
          >
            <rect x={"3.5"} y={"2"} width={"9"} height={"12"} rx={"1.5"} />
            <path d={"M6 6h4M6 8.5h4M6 11h2.5"} />
          </svg>
          <span className={"visually-hidden"}>{"Details"}</span>
        </>,
        quest.id,
      )
    : ctx.button(
        "quest-details",
        <>
          <svg
            width={"13"}
            height={"13"}
            viewBox={"0 0 16 16"}
            fill={"none"}
            stroke={"currentColor"}
            strokeWidth={"1.25"}
            strokeLinecap={"round"}
            strokeLinejoin={"round"}
            aria-hidden={"true"}
          >
            <rect x={"3.5"} y={"2"} width={"9"} height={"12"} rx={"1.5"} />
            <path d={"M6 6h4M6 8.5h4M6 11h2.5"} />
          </svg>
          {" Details"}
        </>,
        quest.id,
      );
  const focus = quest.completed ? "" : ctx.button("focus", "Focus", quest.id);
  const done = quest.completed
    ? ""
    : ctx.button("complete", "Mark done", quest.id);
  const secondary = quest.completed
    ? ctx.button("delete-completion", "Delete", quest.id)
    : committed || onBoard
      ? ""
      : ctx.button("commit", "Add to Today", quest.id);
  return (
    <>
      <div className={"quest task-card-content"} data-task-entry={quest.id}>
        {"\n    "}
        <div className={"quest-info"}>
          {"\n      "}
          <div className={"quest-title"}>
            {quest.completed ? "✓ " : ""}
            {quest.title}
          </div>
          {"\n      "}
          {(!compact || (onBoard && ctx.chosenQuestView() !== "kanban")) &&
          quest.description ? (
            <>
              <p className={"quest-description"}>{quest.description}</p>
            </>
          ) : (
            ""
          )}
          {"\n      "}
          <div className={"task-card-meta"}>
            {project ? project.name + " · " : ""}
            {ctx.safeMinutes(ctx.activeFocus(ctx.state, quest, now))}
            {" / "}
            {quest.target}
            {" min "}
            {showRecurring ? ctx.recurringTaskBadge(quest) : ""}
          </div>
          {"\n    "}
        </div>
        {"\n    "}
        <div className={"task-card-actions"}>
          {"\n      "}
          {compact ? (
            [[[details, focus], done], secondary]
          ) : (
            <>
              {"\n        "}
              {quest.completed ? (
                ""
              ) : (
                <>
                  <div className={"task-card-main-actions"}>
                    {focus}
                    {done}
                  </div>
                </>
              )}
              {"\n        "}
              <div className={"task-card-secondary-actions"}>
                {details}
                {secondary}
              </div>
            </>
          )}
          {"\n    "}
        </div>
        {"\n  "}
      </div>
    </>
  );
}
