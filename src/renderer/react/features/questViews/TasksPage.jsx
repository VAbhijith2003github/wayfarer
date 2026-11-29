import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TasksPage(props) {
  const ctx = useWorkspace();
  const { todayIds, day, now } = props;
  const view = ctx.chosenQuestView();
  const quests = ctx.boardSelection(todayIds, day.key);
  return [
    [
      [
        ctx.heading(
          "Commitments",
          "Tasks",
          "A place for everything you want to move forward.",
        ),
        ctx.questViewControls(view, quests.length),
      ],
      view === "kanban" ? (
        <>
          <p className={"muted small quest-view-note"}>
            {
              "Recurring tasks are grouped by series. Drag cards to reorder or move them \xB7 "
            }
            {ctx.dayLabel(day.key)}
            {" \xB7 Cutoff "}
            {ctx.dueLabel(day.due)}
          </p>
        </>
      ) : view === "list" ? (
        <>
          <p className={"muted small quest-view-note"}>
            {"Recurring tasks are grouped by series."}
          </p>
        </>
      ) : view === "timeline" && ctx.state.settings.timelineMode === "day" ? (
        <>
          <p className={"muted small quest-view-note"}>
            {
              "Drag a task onto the schedule, or use Schedule to set an exact time."
            }
          </p>
        </>
      ) : (
        <>
          <p className={"muted small quest-view-note"}>
            {
              "Drag tasks between days to update their planned dates. Undated tasks use their completion or latest commitment date."
            }
          </p>
        </>
      ),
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
