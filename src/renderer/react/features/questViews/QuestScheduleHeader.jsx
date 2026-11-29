import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestScheduleHeader(props) {
  const ctx = useWorkspace();
  const { title, subtitle, kind, values = "" } = props;
  return (
    <>
      <header className={"row between quest-schedule-header"}>
        <div>
          <span className={"eyebrow"}>{subtitle}</span>
          <h2>{title}</h2>
        </div>
        <div className={"actions"}>
          {"\n    "}
          <button
            type={"button"}
            data-qv-nav={kind + "-previous"}
            aria-label={"Previous " + kind}
          >
            {"\u2039"}
          </button>
          {values}
          {"\n    "}
          <button
            type={"button"}
            data-qv-nav={kind + "-next"}
            aria-label={"Next " + kind}
          >
            {"\u203A"}
          </button>
          <button type={"button"} data-qv-nav={kind + "-today"}>
            {"Today"}
          </button>
        </div>
      </header>
    </>
  );
}
