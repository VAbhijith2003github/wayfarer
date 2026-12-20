import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TasksPage(props) {
  const ctx = useWorkspace();
  const { todayIds, day, now } = props;
  const view = ctx.chosenQuestView();
  const quests = ctx.boardSelection(todayIds, day.key);
  const helpText = view === "kanban"
    ? `Recurring tasks are grouped by series. Drag cards to reorder or move them · ${ctx.dayLabel(day.key)} · Cutoff ${ctx.dueLabel(day.due)}`
    : view === "list"
      ? "Recurring tasks are grouped by series."
      : view === "timeline" && ctx.state.settings.timelineMode === "day"
        ? "Drag a task onto the schedule, or use Schedule to set an exact time."
        : "Drag tasks between days to update their planned dates. Undated tasks use their completion or latest commitment date.";
  return [
    [
      ctx.heading("Commitments", "Tasks", "A place for everything you want to move forward."),
      ctx.questViewControls(view, quests.length, helpText),
    ],
    <>
      <div className={"task-view-window"}>
        <div className={"task-view-body"}>
          {view === "kanban"
            ? ctx.questKanban(todayIds, day, now)
            : view === "calendar"
              ? ctx.questCalendarView(quests, todayIds, day)
              : view === "list"
                ? ctx.questListView(quests, todayIds, now)
                : ctx.questTimelineView(quests, todayIds, day, now)}
        </div>
      </div>
    </>,
  ];
}
