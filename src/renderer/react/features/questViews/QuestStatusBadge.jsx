import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestStatusBadge(props) {
  const ctx = useWorkspace();
  const { quest, todayIds } = props;
  const key = ctx.questColumn(quest, todayIds);
  return (
    <>
      <span className={"quest-status status-" + key}>
        <i aria-hidden={"true"} />
        {ctx.columns.find(([id]) => id === key)[1]}
        {ctx.isFocusLocked(ctx.state, quest) ? " · locked" : ""}
      </span>
    </>
  );
}
