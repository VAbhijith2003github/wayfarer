import { SelectField } from "../../components/SelectField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestViewControls(props) {
  const ctx = useWorkspace();
  const { selected, count, helpText } = props;
  const hasFilters = Boolean(ctx.questFilters.search || ctx.questFilters.status || ctx.questFilters.project);
  return (
    <>
      <div className={"quest-view-toolbar"}>
        <div className="quest-view-control-group">
          <div
            className={"quest-view-switch"}
            role={"group"}
            aria-label={"Task board view"}
          >
          {"\n    "}
          {Object.entries(ctx.questViews).map(([key, label], rowIndex) => (
            <React.Fragment key={key}>
              {
                <>
                  <button
                    type={"button"}
                    data-qv-view={key}
                    aria-pressed={selected === key}
                  >
                    {label}
                  </button>
                </>
              }
            </React.Fragment>
          ))}
          </div>
          <span className="quest-view-help">
            <span tabIndex={0} aria-label={`About ${selected} view`} aria-describedby="task-view-help-text" onMouseDown={(event) => event.preventDefault()}>ⓘ</span>
            <span id="task-view-help-text" role="tooltip">{helpText}</span>
          </span>
        </div>
        {"\n    "}
        <div className={"actions"}>
          {ctx.scheduleUndo ? (
            <>
              <button type={"button"} data-priority={"undo-schedule"}>
                {"Undo date move"}
              </button>
            </>
          ) : (
            ""
          )}
          <button type={"button"} data-priority={"recurring"}>
            {"Recurring tasks"}
          </button>
          <button type={"button"} data-action={"archived-tasks"}>
            {"Archived tasks"}
          </button>
          <button type={"button"} data-qv-clear={""} disabled={!hasFilters}>
            {"Clear filters"}
          </button>
          <span className={"muted small"}>
            {count} {count === 1 ? "task" : "tasks"}
          </span>
        </div>
      </div>
      {"\n    "}
      <div className={"quest-filterbar"}>
        <label className={"quest-search"}>
          <span className={"visually-hidden"}>{"Search tasks"}</span>
          <input
            id={"quest-search"}
            type={"search"}
            placeholder={"Search tasks\u2026"}
            defaultValue={ctx.questFilters.search}
          />
        </label>
        {"\n    "}
        <label>
          <span className={"visually-hidden"}>{"Filter by status"}</span>
          <SelectField data-qv-filter={"status"}>
            <option value={""}>{"All statuses"}</option>
            {ctx.columns.map(([key, label], rowIndex) => (
              <React.Fragment key={key}>
                {
                  <>
                    <option
                      value={key}
                      {...(ctx.questFilters.status === key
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
            ))}
          </SelectField>
        </label>
        {"\n    "}
        <label>
          <span className={"visually-hidden"}>{"Filter by project"}</span>
          <SelectField data-qv-filter={"project"}>
            <option value={""}>{"All projects"}</option>
            {ctx.state.projects.map((p, rowIndex) => (
              <React.Fragment key={p?.id ?? p?.key ?? rowIndex}>
                {
                  <>
                    <option
                      value={p.id}
                      {...(ctx.questFilters.project === p.id
                        ? {
                            selected: true,
                          }
                        : {})}
                    >
                      {p.name}
                    </option>
                  </>
                }
              </React.Fragment>
            ))}
          </SelectField>
        </label>
        {"\n    "}
      </div>
    </>
  );
}
