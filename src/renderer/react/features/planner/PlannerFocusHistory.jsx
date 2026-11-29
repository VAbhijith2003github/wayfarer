import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function PlannerFocusHistory(props) {
  const ctx = useWorkspace();
  const { date } = props;
  const start = +ctx.dayStart(date);
  const end = +ctx.advanceDay(ctx.dayStart(date), 1);
  return ctx.state.sessions
    .filter(
      (session) =>
        session.mode === "focus" &&
        session.start < end &&
        session.start + session.duration > start,
    )
    .map((session, rowIndex) => {
      const localMinute = (time) => {
        const date = new Date(time);
        return (
          date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60
        );
      };
      const from = session.start <= start ? 0 : localMinute(session.start);
      const finish = session.start + session.duration;
      const through = finish >= end ? 1440 : localMinute(finish);
      const title =
        ctx.byId(ctx.state.quests, session.quest)?.title ?? "Focus session";
      const label =
        ctx.appMinuteLabel(Math.floor(from)) +
        "–" +
        ctx.appMinuteLabel(Math.floor(through));
      return (
        <React.Fragment key={session?.id ?? session?.key ?? rowIndex}>
          {
            <>
              <div
                className={"planner-block planner-history-block"}
                data-start={from}
                data-end={Math.max(from + 1, through)}
                title={"Logged focus · " + title + " · " + label}
              >
                {"\n      "}
                <small>
                  {"Focus \xB7 "}
                  {label}
                </small>
                <span>{title}</span>
                {"\n    "}
              </div>
            </>
          }
        </React.Fragment>
      );
    });
}
