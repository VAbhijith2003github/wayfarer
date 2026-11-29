import { DateField } from "../../components/DateField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function TaskDateField(props) {
  const ctx = useWorkspace();
  const { date } = props;
  return (
    <>
      <label>
        <span>
          {"Planned date "}
          <small>{"Optional"}</small>
        </span>
        <DateField
          type={"date"}
          name={"plannedDate"}
          min={"1900-01-01"}
          max={"9999-12-31"}
          defaultValue={date}
        />
      </label>
    </>
  );
}
