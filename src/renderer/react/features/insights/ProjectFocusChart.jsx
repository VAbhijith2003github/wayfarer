import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function ProjectFocusChart(props) {
  const ctx = useWorkspace();
  const { report } = props;
  if (!report.total)
    return (
      <>
        <p className={"muted"}>{"No focus time logged in this period."}</p>
      </>
    );
  const projects = new Map();
  const names = new Map(
    ctx.state.projects.map((project) => [project.id, project.name]),
  );
  for (const task of report.tasks) {
    const key = names.has(task.project) ? task.project : null;
    projects.set(key, (projects.get(key) ?? 0) + task.duration);
  }
  const slices = [...projects].sort((a, b) => b[1] - a[1]);
  const colors = [
    "#4585c5",
    "#2b9a82",
    "#dc8b37",
    "#a66bc4",
    "#d15f7a",
    "#758b45",
    "#7961cf",
    "#61838e",
  ];
  let offset = 0;
  const arcs = slices.map(([id, time], index) => {
    const share = (100 * time) / report.total;
    const color = colors[index % colors.length];
    const name = names.get(id) ?? "Unassigned";
    const arc = (
      <React.Fragment key={id ?? 'unassigned'}>
        <circle
          cx={"60"}
          cy={"60"}
          r={"43"}
          pathLength={"100"}
          fill={"none"}
          stroke={color}
          strokeWidth={"9"}
          strokeDasharray={share + " " + (100 - share)}
          strokeDashoffset={-offset}
          transform={"rotate(-90 60 60)"}
        >
          {"\n      "}
          <title>
            {name}
            {" \xB7 "}
            {ctx.durationLabel(time)}
          </title>
        </circle>
      </React.Fragment>
    );
    offset += share;
    return {
      arc,
      color,
      name,
      time,
    };
  });
  return (
    <>
      <div className={"project-focus-chart"}>
        {"\n    "}
        <div className={"project-donut"}>
          {"\n      "}
          <svg
            viewBox={"0 0 120 120"}
            role={"img"}
            aria-label={"Focus time by project"}
          >
            {"\n        "}
            {arcs.map((item) => item.arc)}
          </svg>
          {"\n      "}
          <div className={"donut-center"}>
            <strong>{ctx.durationLabel(report.total)}</strong>
            <small>{"Total focus"}</small>
          </div>
          {"\n    "}
        </div>
        {"\n    "}
        <ul>
          {arcs.map(({ color, name, time }, rowIndex) => (
            <React.Fragment key={rowIndex}>
              {
                <>
                  <li>
                    {"\n      "}
                    <svg viewBox={"0 0 12 12"} aria-hidden={"true"}>
                      <circle cx={"6"} cy={"6"} r={"5"} fill={color} />
                    </svg>
                    {"\n      "}
                    <span>{name}</span>
                    <strong>{ctx.durationLabel(time)}</strong>
                    {"\n      "}
                    <small>{ctx.percent(time, report.total)}</small>
                  </li>
                </>
              }
            </React.Fragment>
          ))}
        </ul>
        {"\n  "}
      </div>
    </>
  );
}
