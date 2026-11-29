import { DateField } from "../../components/DateField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function PlannerDayView(props) {
  const ctx = useWorkspace();
  const { quests, todayIds, day, now, switcher } = props;
  const date = ctx.plannerDate ?? ctx.dateKey(now);
  const blocks = ctx.plannerBlocks(date);
  const tasks = quests.filter(
    (task) =>
      ctx.questDisplayDate(ctx.state, task) === date ||
      ctx.state.days[date]?.quests.includes(task.id) ||
      blocks.some((block) => block.taskId === task.id),
  );
  const backlog = quests.filter(
    (task) =>
      !task.completed &&
      !task.recurrenceId &&
      !ctx.questDisplayDate(ctx.state, task) &&
      !blocks.some((block) => block.taskId === task.id),
  );
  const title = new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
  }).format(new Date(date + "T12:00:00"));
  const scheduledTasks = tasks.filter((task) =>
    blocks.some((block) => block.taskId === task.id),
  );
  const waitingTasks = tasks.filter(
    (task) => !task.completed && !scheduledTasks.includes(task),
  );
  const taskRow = (task) => {
    const key = ctx.escapeHtml(task.id);
    const slots = blocks
      .filter((block) => block.taskId === task.id)
      .sort((a, b) => a.start - b.start);
    const committed = ctx.state.days[date]?.quests.includes(task.id);
    const status = task.completed ? "Done" : committed ? "Committed" : "";
    return (
      <>
        <div
          className={"planner-task"}
          draggable={!task.completed}
          data-planner-task={key}
        >
          {"\n      "}
          <div className={"planner-task-heading"}>
            {"\n        "}
            <button
              type={"button"}
              className={"planner-task-title"}
              data-action={"quest-details"}
              data-id={key}
            >
              {task.title}
            </button>
            {"\n        "}
            {status ? (
              <>
                <span className={"planner-task-status"}>{status}</span>
              </>
            ) : (
              ""
            )}
            {"\n      "}
          </div>
          {"\n      "}
          {slots.length ? (
            <>
              <div className={"planner-task-slots"}>
                {slots.map((block, rowIndex) => (
                  <React.Fragment key={block?.id ?? block?.key ?? rowIndex}>
                    {
                      <>
                        <button
                          type={"button"}
                          data-action={"planner-edit-block"}
                          data-id={block.id}
                          aria-label={
                            "Edit time block for " +
                            task.title +
                            " at " +
                            ctx.appMinuteLabel(block.start)
                          }
                        >
                          {ctx.appMinuteLabel(block.start)}
                          {"\u2013"}
                          {ctx.appMinuteLabel(block.end)}
                        </button>
                      </>
                    }
                  </React.Fragment>
                ))}
              </div>
            </>
          ) : (
            ""
          )}
          {"\n      "}
          <div className={"planner-task-actions"}>
            {"\n        "}
            {!task.completed
              ? ctx.button(
                  "planner-schedule",
                  ctx.primaryPlannerBlock(task)?.date === date
                    ? "Edit time"
                    : "Set time",
                  task.id,
                )
              : ""}
            {"\n      "}
          </div>
          {"\n    "}
        </div>
      </>
    );
  };
  return (
    <>
      <section className={"card planner-day"}>
        <div className={"planner-toolbar"}>
          {switcher}
          {ctx.questScheduleHeader(
            title,
            "Daily planner",
            "day",
            <>
              <label className={"visually-hidden"} htmlFor={"planner-date"}>
                {"Planner date"}
              </label>
              <DateField
                id={"planner-date"}
                type={"date"}
                min={"1900-01-01"}
                max={"9999-12-31"}
                defaultValue={date}
              />
            </>,
          )}
        </div>
        {"\n    "}
        <div className={"planner-layout"}>
          {"\n      "}
          <div className={"planner-schedule"}>
            {"\n        "}
            <div className={"row between"}>
              <div>
                <h3>{"Schedule"}</h3>
                <span className={"muted small"}>
                  {"Planned blocks and logged focus"}
                </span>
              </div>
              <div className={"actions"}>
                {ctx.plannerUndo?.valid()
                  ? ctx.button("planner-undo", "Undo")
                  : ""}
                {ctx.button("planner-add-block", "＋ Add block")}
              </div>
            </div>
            {"\n        "}
            <div
              className={"planner-scroll"}
              tabIndex={"0"}
              aria-label={"Hourly schedule"}
            >
              <div className={"planner-track"}>
                {"\n          "}
                {Array.from(
                  {
                    length: 24,
                  },
                  (_, hour) => (
                    <>
                      <div className={"planner-hour"}>
                        <span>{ctx.appMinuteLabel(hour * 60)}</span>
                        {"\n            "}
                        <button
                          type={"button"}
                          data-action={"planner-add-block"}
                          data-id={hour * 60}
                          aria-label={
                            "Add block at " + ctx.appMinuteLabel(hour * 60)
                          }
                        />
                      </div>
                    </>
                  ),
                )}
                {"\n          "}
                {date === ctx.dateKey(now) ? (
                  <>
                    <div className={"planner-now"} aria-hidden={"true"}>
                      <span />
                    </div>
                  </>
                ) : (
                  ""
                )}
                {"\n          "}
                <div
                  className={"planner-drop-preview"}
                  hidden={true}
                  aria-hidden={"true"}
                />
                {"\n          "}
                <div className={"planner-blocks"}>
                  {blocks.map((block, rowIndex) => {
                    const task = ctx.byId(ctx.state.quests, block.taskId);
                    const name = task?.title ?? block.title ?? "Task block";
                    const key = block.id;
                    return (
                      <React.Fragment key={block?.id ?? block?.key ?? rowIndex}>
                        {
                          <>
                            <div
                              className={
                                "planner-block" +
                                (task?.completed ? " is-done" : "")
                              }
                              data-planner-block={key}
                              data-start={block.start}
                              data-end={block.end}
                              data-compact={block.end - block.start < 30}
                              draggable={"true"}
                            >
                              {"\n              "}
                              <button
                                type={"button"}
                                data-action={"planner-edit-block"}
                                data-id={key}
                                title={name}
                              >
                                <small>
                                  {ctx.appMinuteLabel(block.start)}
                                  {"\u2013"}
                                  {ctx.appMinuteLabel(block.end)}
                                </small>
                                <span>{name}</span>
                              </button>
                              {"\n              "}
                              <span
                                className={"planner-resize"}
                                aria-hidden={"true"}
                              />
                              {"\n            "}
                            </div>
                          </>
                        }
                      </React.Fragment>
                    );
                  })}
                  {ctx.plannerFocusHistory(date)}
                </div>
                {"\n        "}
              </div>
            </div>
            {"\n      "}
          </div>
          {"\n      "}
          <aside className={"planner-task-list"}>
            {"\n        "}
            <div className={"planner-unschedule-drop"} hidden={true}>
              {"Drop here to unschedule this block"}
            </div>
            {"\n        "}
            <div className={"row between"}>
              <h3>{"Day tasks"}</h3>
              <button type={"button"} data-qv-add={date}>
                {"\uFF0B Add task"}
              </button>
            </div>
            {"\n        "}
            <section className={"planner-task-group"}>
              <h4>{"To schedule"}</h4>
              {"\n          "}
              {waitingTasks.length ? (
                waitingTasks.map(taskRow)
              ) : (
                <>
                  <p className={"muted small"}>
                    {"Nothing waiting for a time slot."}
                  </p>
                </>
              )}
            </section>
            {"\n        "}
            {scheduledTasks.length ? (
              <>
                <section className={"planner-task-group"}>
                  <h4>{"Scheduled"}</h4>
                  {scheduledTasks.map(taskRow)}
                </section>
              </>
            ) : (
              ""
            )}
            {"\n        "}
            {tasks.some(
              (task) => task.completed && !scheduledTasks.includes(task),
            ) ? (
              <>
                <section className={"planner-task-group"}>
                  <h4>{"Done"}</h4>
                  {tasks
                    .filter(
                      (task) =>
                        task.completed && !scheduledTasks.includes(task),
                    )
                    .map(taskRow)}
                </section>
              </>
            ) : (
              ""
            )}
            {"\n        "}
            {backlog.length ? (
              <>
                <details>
                  <summary>
                    {"Backlog \xB7 "}
                    {backlog.length}
                  </summary>
                  <p className={"muted small"}>
                    {"Choose a task to bring into this day."}
                  </p>
                  {backlog.map(taskRow)}
                </details>
              </>
            ) : (
              ""
            )}
            {"\n      "}
          </aside>
          {"\n    "}
        </div>
      </section>
    </>
  );
}
