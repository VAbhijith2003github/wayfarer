import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
import { AppTimeInput } from "./AppTimeInput";
export function TaskScheduleFields(props) {
  const ctx = useWorkspace();
  const { task = {} } = props;
  return (
    <>
      <label>
        {"Scheduled time "}
        <small>{"Optional"}</small>
        <AppTimeInput name={"scheduledTime"} value={task.reminderTime ?? ""} optional />
      </label>
      {"\n    "}
      <p
        className={"muted small"}
        data-task-time-preview={""}
        role={"status"}
      />
    </>
  );
}
