import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TaskFocusField(props) {
  const ctx = useWorkspace();
  const { target } = props;
  return (
    <>
      <label>
        {"Focus target (min)"}
        <input
          type={"number"}
          name={"target"}
          min={"1"}
          max={"1440"}
          required={true}
          defaultValue={target}
        />
      </label>
    </>
  );
}
