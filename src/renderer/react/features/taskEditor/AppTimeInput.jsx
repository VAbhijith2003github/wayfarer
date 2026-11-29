import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function AppTimeInput(props) {
  const ctx = useWorkspace();
  const { name, value, attributes = "" } = props;
  const [hour, minute] = value.split(":").map(Number);
  const pattern = ctx.timeFormat12()
    ? "(0?[1-9]|1[0-2]):[0-5][0-9] [AaPp][Mm]"
    : "(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]";
  const example = ctx.timeFormat12() ? "3:30 PM" : "15:30";
  return (
    <>
      <input
        type={"text"}
        name={name}
        defaultValue={ctx.appMinuteLabel(hour * 60 + minute)}
        pattern={pattern}
        title={"Use the format " + example}
        placeholder={example}
        required={true}
        {...attributes}
      />
    </>
  );
}
