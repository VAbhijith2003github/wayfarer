import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function InsightGauge(props) {
  const ctx = useWorkspace();
  const { done, total, caption } = props;
  const share = total ? Math.max(0, Math.min(100, (100 * done) / total)) : 0;
  return (
    <>
      <div className={"insight-gauge"}>
        {"\n    "}
        <svg viewBox={"0 0 100 100"} aria-hidden={"true"}>
          {"\n      "}
          <circle className={"gauge-track"} cx={"50"} cy={"50"} r={"43"} />
          {"\n      "}
          {share ? (
            <>
              <circle
                className={"gauge-fill"}
                cx={"50"}
                cy={"50"}
                r={"43"}
                pathLength={"100"}
                strokeDasharray={share + " 100"}
                transform={"rotate(-90 50 50)"}
              />
            </>
          ) : (
            ""
          )}
          {"\n    "}
        </svg>
        {"\n    "}
        <div className={"donut-center"}>
          <strong className={"insight-value"}>
            {ctx.percent(done, total)}
          </strong>
          <small>{caption}</small>
        </div>
        {"\n  "}
      </div>
    </>
  );
}
