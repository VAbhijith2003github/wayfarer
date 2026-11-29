import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function ChartBar(props) {
  const ctx = useWorkspace();
  const { duration, x, slot, max, title = "" } = props;
  const height = duration ? Math.max(3, (duration / max) * 100) : 2;
  return (
    <>
      <rect
        className={duration ? "activity-bar" : "activity-zero"}
        x={x + slot * 0.13}
        y={106 - height}
        width={slot * 0.74}
        height={height}
        rx={"2"}
      >
        {title}
      </rect>
    </>
  );
}
