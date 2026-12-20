import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";

const HOUR_WIDTH = 88;

export function DayTimeline({ date, now, planned, focus, interactive = false, emptyAction }) {
  const ctx = useWorkspace();
  const scrollRef = React.useRef(null);
  const today = date === ctx.dateKey(now);
  const current = new Date(now);
  const minute = current.getHours() * 60 + current.getMinutes() + current.getSeconds() / 60;
  const nowLeft = minute * HOUR_WIDTH / 60;
  const empty = !planned.length && !focus.length;

  React.useEffect(() => {
    if (!interactive && scrollRef.current) scrollRef.current.scrollLeft = Math.max(0, nowLeft - 180);
  }, [date, interactive]);

  return <div className={`day-timeline ${interactive ? "day-timeline-planner" : "day-timeline-overview"}`}>
    {empty && !interactive && <div className="day-timeline-empty">
      <p>Nothing scheduled or logged today</p>
      <button type="button" data-action="goto-quests" onClick={emptyAction}>Open planner</button>
    </div>}
    <div className="day-timeline-layout">
      <div className="day-timeline-labels" aria-hidden="true"><span /><strong>Planned</strong><strong>Focus logged</strong></div>
      <div className={interactive ? "planner-scroll day-timeline-scroll" : "day-timeline-scroll"} ref={scrollRef} tabIndex={0} role="region" aria-label="Horizontal daily timeline">
        <div className={interactive ? "planner-track day-timeline-track" : "day-timeline-track"} style={{ "--past-width": today ? `${nowLeft}px` : "0px" }}>
          <div className="day-timeline-axis">{Array.from({ length: 25 }, (_, hour) => <div key={hour} className={interactive && hour < 24 ? "planner-hour day-timeline-hour" : "day-timeline-hour"} style={{ left: `${hour * HOUR_WIDTH}px` }}>
            <span>{ctx.appMinuteLabel(hour * 60)}</span>
            {interactive && hour < 24 && <button type="button" data-action="planner-add-block" data-id={hour * 60} aria-label={`Add block at ${ctx.appMinuteLabel(hour * 60)}`} />}
          </div>)}</div>
          <div className="day-timeline-lane day-timeline-planned" aria-label="Planned blocks">
            <div className={interactive ? "planner-blocks day-timeline-items" : "day-timeline-items"}>{planned.map(item => item.node)}</div>
            {interactive && <div className="planner-drop-preview" hidden aria-hidden="true" />}
          </div>
          <div className="day-timeline-lane day-timeline-focus" aria-label="Logged focus sessions">
            <div className={interactive ? "planner-blocks day-timeline-items" : "day-timeline-items"}>{focus.map(item => item.node)}</div>
          </div>
          {today && <div className={interactive ? "planner-now day-timeline-now" : "day-timeline-now"} style={{ left: `${nowLeft}px` }} aria-label={`Now, ${ctx.appMinuteLabel(Math.floor(minute))}`}><span>Now · {ctx.appMinuteLabel(Math.floor(minute))}</span></div>}
        </div>
      </div>
    </div>
  </div>;
}
