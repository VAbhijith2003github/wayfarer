import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function FocusTimerCard(props) {
  const ctx = useWorkspace();
  const { next } = props;
  const ready = Boolean(ctx.breakOffer());
  const timer = ctx.state.timer;
  const task = ctx.byId(ctx.state.quests, timer?.quest) ?? next;
  return (
    <>
      <article className={"card timer-card"}>
        <div className={"eyebrow"}>
          {timer?.mode === "rest"
            ? "Rest interval"
            : ready
              ? ready.completed ? "Focus complete" : "Focus ended early"
              : "Focus timer"}
          {timer?.shared ? " · Shared across devices" : ""}
        </div>
        {"\n    "}
        <div className={"timer mono"} id={"clock"} />
        <div className={"muted"}>
          {timer?.mode === "rest"
            ? "Take a breath before your next task."
            : ready
              ? "Ready for a break?"
              : (task?.title ?? "Choose a task to begin.")}
        </div>
        {"\n    "}
        <div className={"actions"}>
          {timer
            ? [
                ctx.button(
                  timer.started === null ? "resume" : "pause",
                  timer.started === null ? "Resume" : "Pause",
                  "",
                  true,
                ),
                ctx.button("stop", "End session"),
              ]
            : ready
              ? [
                  ctx.button("rest", "Start break", "", true),
                  next
                    ? ctx.button("focus", "Start focus", next.id)
                    : ctx.button("new", "Add a task"),
                ]
              : [
                  next
                    ? ctx.button("focus", "Start focus", next.id, true)
                    : ctx.button("new", "Add a task", "", true),
                  ctx.button("rest", "Take a break"),
                ]}
          {"\n      "}
          {ctx.button("fullscreen-focus", "Full screen")}
          {"\n    "}
        </div>
        <div className={"timer-sound"}>
          {"\n      "}
          <button
            type={"button"}
            className={"timer-sound-toggle"}
            data-action={"toggle-focus-sound"}
            aria-expanded={ctx.soundExpanded}
            aria-controls={"timer-sound-panel"}
          >
            {"Sound "}
            <span className={"timer-sound-chevron"} aria-hidden={"true"}>
              <svg
                width={"12"}
                height={"12"}
                viewBox={"0 0 12 12"}
                fill={"none"}
                stroke={"currentColor"}
                strokeWidth={"1.4"}
                strokeLinecap={"round"}
                strokeLinejoin={"round"}
              >
                <path d={"m3 4.5 3 3 3-3"} />
              </svg>
            </span>
          </button>
          {"\n      "}
          <div
            id={"timer-sound-panel"}
            className={"timer-sound-panel"}
            {...(ctx.soundExpanded
              ? {}
              : {
                  inert: true,
                })}
          >
            {"\n        "}
            <div className={"timer-sound-panel-inner"}>
              {ctx.focusAudioControls()}
            </div>
            {"\n      "}
          </div>
          {"\n    "}
        </div>
      </article>
    </>
  );
}
