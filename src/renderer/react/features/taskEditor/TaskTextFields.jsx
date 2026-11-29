import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TaskTextFields(props) {
  const ctx = useWorkspace();
  const { task = {} } = props;
  return (
    <>
      <label className={"task-name-field"}>
        {"Task name"}
        <input
          name={"title"}
          maxLength={"100"}
          required={true}
          autoFocus={true}
          placeholder={"What needs doing?"}
          defaultValue={task.title}
        />
        <small className={"muted"}>
          {
            "Add @3:30pm or @15:30 to the name or description to set a reminder."
          }
        </small>
      </label>
      {"\n    "}
      <label>
        <span>
          {"Description "}
          <small>{"Optional"}</small>
        </span>
        <textarea
          name={"description"}
          rows={"5"}
          maxLength={"4000"}
          placeholder={"Add notes or a definition of done"}
        >
          {task.description}
        </textarea>
      </label>
    </>
  );
}
