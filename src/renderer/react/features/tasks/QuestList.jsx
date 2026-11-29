import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestList(props) {
  const ctx = useWorkspace();
  const {
    tasks,
    today,
    now,
    empty,
    showRecurring = false,
    compact = false,
  } = props;
  return tasks.length ? (
    <>
      <div className={"list"}>
        {tasks.map((quest) =>
          ctx.questRow(quest, today, now, false, showRecurring, compact),
        )}
      </div>
    </>
  ) : (
    <>
      <p className={"muted"}>{empty}</p>
    </>
  );
}
