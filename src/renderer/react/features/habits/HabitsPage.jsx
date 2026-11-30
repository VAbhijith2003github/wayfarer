import { CheckboxField } from "../../components/CheckboxField";
import { DateField } from "../../components/DateField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function HabitsPage(props) {
  const ctx = useWorkspace();
  const {} = props;
  const info = ctx.habitMonthInfo(
    ctx.habitMonth ?? ctx.dateKey(Date.now()).slice(0, 7),
  );
  const habits = ctx.visibleHabits();
  const today = ctx.dateKey(Date.now());
  const previous = ctx.state.habitMonths?.[info.previous] ?? [];
  const days = Array.from(
    {
      length: info.days,
    },
    (_, index) => info.key + "-" + String(index + 1).padStart(2, "0"),
  );
  const tableView = ctx.state.settings.habitView === "table";
  const firstWeekday = new Date(info.key + "-01T12:00:00").getDay();
  const weekdays = Array.from(
    {
      length: 7,
    },
    (_, index) =>
      new Date(2024, 0, 7 + index).toLocaleDateString(undefined, {
        weekday: "short",
      }),
  );
  return [
    ctx.heading(
      "Consistency",
      "Habit tracker",
      "Track daily habits in a heatmap or a monthly table.",
    ),
    <>
      <section className={"card habit-month"}>
        {"\n      "}
        <div className={"row between habit-month-header"}>
          {"\n        "}
          <div>
            <span className={"eyebrow"}>{"Monthly habits"}</span>
            <h2>{info.title}</h2>
            <span className="habit-today-indicator">
              <span aria-hidden="true" className="habit-today-dot" />
              {"Today · "}
              <time dateTime={today}>
                {new Date(today + "T12:00:00").toLocaleDateString(undefined, {
                  weekday: "short", day: "numeric", month: "short",
                })}
              </time>
            </span>
            {"\n          "}
            <p id={"habit-month-summary"} className={"muted small"}>
              {habits.length}
              {" habits \xB7 "}
              {ctx.habitTotal(info.key)}
              {" check-ins"}
            </p>
          </div>
          {"\n        "}
          <div className={"actions"}>
            {"\n          "}
            <div
              className={"quest-view-switch"}
              role={"group"}
              aria-label={"Habit view"}
            >
              {"\n            "}
              <button
                type={"button"}
                data-habit-action={"heatmap"}
                aria-pressed={!tableView}
              >
                {"Heatmap"}
              </button>
              {"\n            "}
              <button
                type={"button"}
                data-habit-action={"table"}
                aria-pressed={tableView}
              >
                {"Table"}
              </button>
              {"\n          "}
            </div>
            {"\n          "}
            <button
              type={"button"}
              data-habit-action={"previous"}
              aria-label={"Previous month"}
              {...(info.key === "1900-01"
                ? {
                    disabled: true,
                  }
                : {})}
            >
              {"\u2039"}
            </button>
            {"\n          "}
            <label className={"visually-hidden"} htmlFor={"habit-month-picker"}>
              {"Habit tracking month"}
            </label>
            {"\n          "}
            <DateField
              id={"habit-month-picker"}
              type={"month"}
              min={"1900-01"}
              max={"9999-12"}
              defaultValue={info.key}
            />
            {"\n          "}
            <button
              type={"button"}
              data-habit-action={"next"}
              aria-label={"Next month"}
              {...(info.key === "9999-12"
                ? {
                    disabled: true,
                  }
                : {})}
            >
              {"\u203A"}
            </button>
            {"\n          "}
            <button type={"button"} data-habit-action={"current"}>
              {"This month"}
            </button>
            {"\n        "}
          </div>
          {"\n      "}
        </div>
        {"\n      "}
        <div className={"row between habit-month-tools"}>
          <span className={"muted small"}>
            {"Completed +5 XP \xB7 Missed \u22125 XP at midnight."}
          </span>
          {"\n        "}
          <div className={"actions"}>
            {previous.length ? (
              <>
                <button type={"button"} data-habit-action={"copy"}>
                  {"Use last month\u2019s habits"}
                </button>
              </>
            ) : (
              ""
            )}
            {"\n          "}
            <button
              type={"button"}
              className={"primary"}
              data-habit-action={"add"}
            >
              {"\uFF0B Add habit"}
            </button>
          </div>
        </div>
        {"\n      "}
        <div className={"habit-view-window"}>
          <div className={"habit-view-body"}>
            {"\n      "}
            <p className={"habit-xp-note muted small"}>
              {tableView
                ? "Check or uncheck a day in the table."
                : "Select a square to check or uncheck a day. Weeks run down each column."}
            </p>
            {"\n      "}
            {habits.length ? (
              tableView ? (
                ctx.habitTable(habits, days, today, info)
              ) : (
                <>
                  <div
                    className={"habit-heatmap-legend muted small"}
                    aria-label={"Heatmap legend"}
                  >
                    {"\n        "}
                    <span>
                      <i />
                      {" Unchecked"}
                    </span>
                    <span>
                      <i className={"heatmap-complete"} />
                      {" Completed"}
                    </span>
                    {"\n        "}
                    <span>
                      <i className={"heatmap-future"} />
                      {" Upcoming"}
                    </span>
                    <span>
                      <i className={"heatmap-today"} />
                      {" Today"}
                    </span>
                    {"\n      "}
                  </div>
                  <div className={"habit-heatmaps"}>
                    {"\n        "}
                    {habits.map((habit, rowIndex) => (
                      <React.Fragment key={habit?.id ?? habit?.key ?? rowIndex}>
                        {
                          <>
                            <section
                              className={"habit-heatmap-card"}
                              data-habit-row={habit.id}
                            >
                              {"\n          "}
                              <div className={"row between"}>
                                <h3>{habit.name}</h3>
                                {"\n            "}
                                <div className={"actions"}>
                                  {"\n              "}
                                  <button
                                    type={"button"}
                                    data-habit-action={"rename"}
                                    data-habit-id={habit.id}
                                  >
                                    {"Rename"}
                                  </button>
                                  {"\n              "}
                                  <button
                                    type={"button"}
                                    className={"habit-remove"}
                                    data-habit-action={"remove"}
                                    data-habit-id={habit.id}
                                    aria-label={"Remove " + habit.name}
                                  >
                                    {"\xD7"}
                                  </button>
                                  {"\n            "}
                                </div>
                                {"\n          "}
                              </div>
                              {"\n          "}
                              <p className={"habit-row-total muted small"}>
                                {"Check-ins: "}
                                {ctx.habitCheckCount(habit, info.key)}
                              </p>
                              {"\n          "}
                              <div
                                className={"habit-heatmap-grid"}
                                role={"group"}
                                aria-label={habit.name + " heatmap"}
                              >
                                {"\n            "}
                                {weekdays.map((label, rowIndex) => (
                                  <React.Fragment
                                    key={label?.id ?? label?.key ?? rowIndex}
                                  >
                                    {
                                      <>
                                        <span
                                          className={"heatmap-weekday"}
                                          aria-hidden={"true"}
                                        >
                                          {label}
                                        </span>
                                      </>
                                    }
                                  </React.Fragment>
                                ))}
                                {"\n            "}
                                {Array.from(
                                  {
                                    length: firstWeekday,
                                  },
                                  () => (
                                    <>
                                      <span aria-hidden={"true"} />
                                    </>
                                  ),
                                )}
                                {"\n            "}
                                {days.map((date, rowIndex) => {
                                  const label =
                                    habit.name +
                                    ", " +
                                    ctx.dayLabel(date) +
                                    ", " +
                                    date.slice(0, 4);
                                  return (
                                    <React.Fragment
                                      key={date?.id ?? date?.key ?? rowIndex}
                                    >
                                      {
                                        <>
                                          <label
                                            className={
                                              "heatmap-day " +
                                              (date === today
                                                ? "heatmap-today"
                                                : "")
                                            }
                                            title={label}
                                            aria-current={date === today ? "date" : undefined}
                                          >
                                            {"\n                "}
                                            <CheckboxField
                                              type={"checkbox"}
                                              data-habit-check={habit.id}
                                              data-day={date}
                                              aria-label={label}
                                              {...(date > today
                                                ? {
                                                    disabled: true,
                                                  }
                                                : {})}
                                              {...(habit.checked?.[date]
                                                ? {
                                                    defaultChecked: true,
                                                  }
                                                : {})}
                                            />
                                            {"\n                "}
                                            <span aria-hidden={"true"}>
                                              {Number(date.slice(-2))}
                                            </span>
                                            {"\n              "}
                                          </label>
                                        </>
                                      }
                                    </React.Fragment>
                                  );
                                })}
                                {"\n          "}
                              </div>
                              {"\n        "}
                            </section>
                          </>
                        }
                      </React.Fragment>
                    ))}
                    {"\n      "}
                  </div>
                </>
              )
            ) : (
              <>
                <div className={"habit-empty"}>
                  <span aria-hidden={"true"}>{"\u25CB \u25CB \u25CB"}</span>
                  <h3>{"What would you like to make a habit?"}</h3>
                  <p className={"muted"}>
                    {"Add your first habit to start filling in the days of "}
                    {info.title}
                    {"."}
                  </p>
                  {"\n          "}
                  <button type={"button"} data-habit-action={"add"}>
                    {"Add your first habit"}
                  </button>
                </div>
              </>
            )}
            {"\n      "}
          </div>
        </div>
        {"\n    "}
      </section>
    </>,
  ];
}
