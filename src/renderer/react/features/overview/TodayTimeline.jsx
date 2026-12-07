import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
import { DayTimeline } from "../planner/DayTimeline";

export function TodayTimeline({ date, now }) {
  const ctx = useWorkspace();
  const start = +ctx.dayStart(date);
  const end = +ctx.advanceDay(ctx.dayStart(date), 1);
  const position = timestamp => Math.max(0, Math.min(1440, (timestamp - start) / (end - start) * 1440));
  const planned = ctx.plannerBlocks(date)
    .filter(block => Number.isFinite(block.start) && Number.isFinite(block.end) && block.end > block.start)
    .map(block => {
      const title = ctx.byId(ctx.state.quests, block.taskId)?.title ?? block.title ?? "Time block";
      const time = `${ctx.appMinuteLabel(block.start)}–${ctx.appMinuteLabel(block.end)}`;
      return { key: block.id, start: block.start, end: block.end, node: <div key={block.id} className="day-timeline-block" style={{ left: `${block.start * 88 / 60}px`, width: `${Math.max(13, (block.end - block.start) * 88 / 60)}px` }} title={`${title} · ${time}`}><strong>{title}</strong><small>{time}</small></div> };
    });
  const focus = ctx.state.sessions
    .filter(session => session.mode === "focus" && Number.isFinite(session.start) && Number.isFinite(session.duration) && session.duration > 0 && session.start < end && session.start + session.duration > start)
    .map((session, index) => {
      const from = position(Math.max(start, session.start));
      const through = position(Math.min(end, session.start + session.duration));
      const title = ctx.byId(ctx.state.quests, session.quest)?.title ?? "Focus session";
      const time = `${ctx.appMinuteLabel(Math.floor(from))}–${ctx.appMinuteLabel(Math.floor(through))}`;
      return { key: session.id ?? index, start: from, end: through, node: <div key={session.id ?? index} className="day-timeline-block" style={{ left: `${from * 88 / 60}px`, width: `${Math.max(7, (through - from) * 88 / 60)}px` }} title={`${title} · ${time}`}><strong>{title}</strong><small>{time}</small></div> };
    });
  return <section className="card overview-timeline" aria-label="Today's timeline">
    <div className="row between"><h2>Today's timeline</h2><span className="muted small">Scroll sideways to see the full day</span></div>
    <DayTimeline date={date} now={now} planned={planned} focus={focus} emptyAction={() => { ctx.state.settings.questView = "timeline"; ctx.state.settings.timelineMode = "day"; ctx.plannerDate = date; }} />
  </section>;
}
