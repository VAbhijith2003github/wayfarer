import { SelectField } from "../../components/SelectField";
import { DateField } from "../../components/DateField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function FocusReport(props) {
  const ctx = useWorkspace();
  const {} = props;
  const { preset, project, from, through } = ctx.selectedReportRange();
  const report = ctx.focusReport(
    ctx.state.sessions,
    ctx.state.quests,
    from,
    through,
    project,
    true,
  );
  const [visibleTasks, setVisibleTasks] = React.useState(12);
  React.useEffect(() => setVisibleTasks(12), [from, through, project]);
  const showMoreTasks = () => setVisibleTasks(count => Math.min(count + 12, report?.tasks.length ?? count));
  const options = Object.entries(ctx.reportOptions).map(
    ([key, label], rowIndex) => (
      <React.Fragment key={key}>
        {
          <>
            <option
              value={key}
              {...(key === preset
                ? {
                    selected: true,
                  }
                : {})}
            >
              {label}
            </option>
          </>
        }
      </React.Fragment>
    ),
  );
  return [
    ctx.heading(
      "Focus analytics",
      "Reports",
      "Explore how you spent your focus time.",
    ),
    <>
      <section className={"card report-controls"}>
        <label>
          {"Time range"}
          <SelectField data-report={"preset"}>{options}</SelectField>
        </label>
        {"\n      "}
        {preset === "day" || preset === "custom" ? (
          <>
            <label>
              {preset === "day" ? "Day" : "From"}
              <DateField
                type={"date"}
                data-report={"from"}
                defaultValue={from}
              />
            </label>
          </>
        ) : (
          ""
        )}
        {"\n      "}
        {preset === "custom" ? (
          <>
            <label>
              {"Through"}
              <DateField
                type={"date"}
                data-report={"through"}
                defaultValue={through}
              />
            </label>
          </>
        ) : (
          ""
        )}
        {"\n      "}
        <label>
          {"Project"}
          <SelectField data-report={"project"}>
            <option value={""}>{"All projects"}</option>
            {"\n      "}
            {ctx.state.projects.map((item, rowIndex) => (
              <React.Fragment key={item?.id ?? item?.key ?? rowIndex}>
                {
                  <>
                    <option
                      value={item.id}
                      {...(item.id === project
                        ? {
                            selected: true,
                          }
                        : {})}
                    >
                      {item.name}
                    </option>
                  </>
                }
              </React.Fragment>
            ))}
          </SelectField>
        </label>
      </section>
      {"\n      "}
      {report ? (
        <>
          <div className={"report-metrics"}>
            {"\n      "}
            <article className={"card"}>
              <span className={"eyebrow"}>{"Focus time"}</span>
              <strong>{ctx.durationLabel(report.total)}</strong>
            </article>
            {"\n      "}
            <article className={"card"}>
              <span className={"eyebrow"}>{"Focus intervals"}</span>
              <strong>{report.intervals}</strong>
            </article>
            {"\n      "}
            <article className={"card"}>
              <span className={"eyebrow"}>{"Tasks tracked"}</span>
              <strong>
                {new Set(report.tasks.map((task) => task.id)).size}
              </strong>
            </article>
          </div>
          {"\n      "}
          <div className={"grid"}>
            <article className={"card"}>
              <div className={"row between"}>
                <h2>{"Focus over time"}</h2>
                <span className={"muted small"}>{"Daily"}</span>
              </div>
              {"\n      "}
              {ctx.activityChart(report, true)}
              <div className={"row between muted small"}>
                <span>{from}</span>
                <span>{through}</span>
              </div>
              {"\n      "}
              <p className={"muted small"}>
                {
                  "Logged focus only. Sessions that cross midnight count toward each day they overlap."
                }
              </p>
            </article>
            {"\n      "}
            <article className={"card"}>
              <h2>{"Time by task"}</h2>
              {"\n      "}
              <div className={"report-task-scroll"} role={"region"} aria-label={"Time by task list"} tabIndex={0}
                onScroll={event => { const list = event.currentTarget; if (list.scrollTop + list.clientHeight >= list.scrollHeight - 80) showMoreTasks(); }}>
              {report.tasks.length ? (
                report.tasks.slice(0, visibleTasks).map((task, rowIndex) => {
                  const share = (100 * task.duration) / report.total;
                  return (
                    <React.Fragment key={task?.id ?? task?.key ?? rowIndex}>
                      {
                        <>
                          <div className={"task-time"}>
                            <div className={"row between"}>
                              <span className={"report-task-name"}>
                                {task.title}
                              </span>
                              <span className={"report-task-duration"}>
                                {ctx.durationLabel(task.duration)}
                              </span>
                            </div>
                            {"\n          "}
                            <div className={"row between small muted"}>
                              <span>
                                {ctx.byId(ctx.state.projects, task.project)
                                  ?.name ?? "No project"}
                              </span>
                              <span>
                                {share.toFixed(1)}
                                {"%"}
                              </span>
                            </div>
                            {"\n          "}
                            <progress
                              value={share}
                              max={"100"}
                              aria-label={"Share of logged focus time"}
                            />
                          </div>
                        </>
                      }
                    </React.Fragment>
                  );
                })
              ) : (
                <>
                  <p className={"muted"}>
                    {"No focus time logged for this range and project."}
                  </p>
                </>
              )}
              </div>
              {report.tasks.length > 12 && <div className={"row between muted small report-task-footer"}>
                <span>{`Showing ${Math.min(visibleTasks, report.tasks.length)} of ${report.tasks.length} tasks`}</span>
              </div>}
            </article>
          </div>
        </>
      ) : (
        <>
          <p className={"bad"}>
            {"Choose an end date on or after the start date."}
          </p>
        </>
      )}
    </>,
  ];
}
