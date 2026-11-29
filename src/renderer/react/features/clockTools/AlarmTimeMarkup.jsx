import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function AlarmTimeMarkup(props) {
  const ctx = useWorkspace();
  const { at } = props;
  return ctx
    .appTimeFormatter()
    .formatToParts(at)
    .map(({ type, value }) =>
      type === "dayPeriod" ? (
        <>
          <span className={"alarm-period"}>{value}</span>
        </>
      ) : (
        ctx.escapeHtml(value)
      ),
    );
}
