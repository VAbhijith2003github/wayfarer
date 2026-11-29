import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TaskLayout(props) {
  const ctx = useWorkspace();
  const { content, planning } = props;
  return (
    <>
      <div className={"new-task-grid"}>
        <div className={"new-task-content"}>{content}</div>
        <div className={"new-task-planning"}>{planning}</div>
      </div>
    </>
  );
}
