import React, { useLayoutEffect } from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function ActivityChart(props) {
  const ctx = useWorkspace();
  const { report, interactive = false } = props;
  useLayoutEffect(() => {
    if (!interactive) return;
    ctx.reportChartData = report;
    return () => {
      if (ctx.reportChartData === report) ctx.reportChartData = null;
    };
  }, [ctx, interactive, report]);
  if (interactive) {
    return (
      <>
        <div className={"report-chart"}>
          <div
            className={"report-chart-label"}
            aria-live={"polite"}
            aria-atomic={"true"}
          >
            {"\n      "}
            <span data-chart-date={""}>{"Explore the chart"}</span>
            <strong data-chart-time={""} />
            {"\n    "}
          </div>
          <div
            className={"report-chart-scroll"}
            tabIndex={"0"}
            role={"group"}
            aria-label={
              "Daily focus chart. Use left and right arrow keys to explore days."
            }
          >
            {"\n      "}
            <div className={"report-chart-track"}>
              <svg
                className={"activity-chart"}
                height={"110"}
                aria-hidden={"true"}
              />
            </div>
            {"\n    "}
          </div>
        </div>
      </>
    );
  }
  const max = report.buckets.reduce(
    (largest, bucket) => Math.max(largest, bucket.duration),
    1,
  );
  const slot = 600 / report.buckets.length;
  return (
    <>
      <svg
        className={"activity-chart"}
        viewBox={"0 0 600 110"}
        preserveAspectRatio={"none"}
        role={"img"}
        aria-label={"Focus time across the selected dates"}
      >
        {"\n    "}
        {report.buckets.map((bucket, index) =>
          ctx.chartBar(
            bucket.duration,
            index * slot,
            slot,
            max,
            <>
              <title>
                {ctx.dayLabel(ctx.dateKey(bucket.start))}
                {" \xB7 "}
                {ctx.durationLabel(bucket.duration)}
              </title>
            </>,
          ),
        )}
      </svg>
    </>
  );
}
