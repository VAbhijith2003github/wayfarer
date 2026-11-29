import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TaskScheduleFields(props) {
  const ctx = useWorkspace();
  const { task = {} } = props;
  return (
    <>
      <label>
        {"Scheduled time "}
        <small>{"Optional"}</small>
        <input
          name={"scheduledTime"}
          type={"time"}
          defaultValue={task.reminderTime}
        />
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
