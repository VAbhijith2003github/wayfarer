import { CheckboxField } from "../../components/CheckboxField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function HabitTable(props) {
  const ctx = useWorkspace();
  const { habits, days, today, info } = props;
  return (
    <>
      <div
        className={"habits-scroll"}
        role={"region"}
        aria-label={"Daily habit checkmarks"}
        tabIndex={"0"}
      >
        {"\n    "}
        <table className={"habits-table"}>
          <caption className={"visually-hidden"}>
            {info.title}
            {" habit tracker"}
          </caption>
          {"\n      "}
          <colgroup>
            <col className={"habit-name-col"} />
            {days.map((rowIndex) => (
              <React.Fragment key={rowIndex?.id ?? rowIndex?.key ?? rowIndex}>
                {
                  <>
                    <col className={"habit-day-col"} />
                  </>
                }
              </React.Fragment>
            ))}
            <col className={"habit-total-col"} />
          </colgroup>
          {"\n      "}
          <thead>
            <tr>
              <th scope={"col"} className={"habit-name-cell"}>
                {"Habit"}
              </th>
              {"\n        "}
              {days.map((date, rowIndex) => (
                <React.Fragment key={date?.id ?? date?.key ?? rowIndex}>
                  {
                    <>
                      <th
                        scope={"col"}
                        className={date === today ? "habit-today" : ""}
                        aria-current={date === today ? "date" : undefined}
                        aria-label={ctx.dayLabel(date) + (date === today ? ", today" : "")}
                      >
                        <span className="habit-date-number">{Number(date.slice(-2))}</span>
                        <small className="habit-weekday">
                          {new Date(date + "T12:00:00").toLocaleDateString(undefined, { weekday: "short" })}
                        </small>
                      </th>
                    </>
                  }
                </React.Fragment>
              ))}
              {"\n        "}
              <th scope={"col"}>{"Total"}</th>
            </tr>
          </thead>
          {"\n      "}
          <tbody>
            {habits.map((habit, rowIndex) => (
              <React.Fragment key={habit?.id ?? habit?.key ?? rowIndex}>
                {
                  <>
                    <tr data-habit-row={habit.id}>
                      {"\n        "}
                      <th scope={"row"} className={"habit-name-cell"}>
                        <div className={"habit-name-content"}>
                          {"\n          "}
                          <button
                            type={"button"}
                            className={"habit-name"}
                            data-habit-action={"rename"}
                            data-habit-id={habit.id}
                            title={"Rename habit"}
                          >
                            {habit.name}
                          </button>
                          {"\n          "}
                          <button
                            type={"button"}
                            className={"habit-remove"}
                            data-habit-action={"remove"}
                            data-habit-id={habit.id}
                            aria-label={"Remove " + habit.name}
                          >
                            {"\xD7"}
                          </button>
                          {"\n        "}
                        </div>
                      </th>
                      {"\n        "}
                      {days.map((date, rowIndex) => (
                        <React.Fragment key={date?.id ?? date?.key ?? rowIndex}>
                          {
                            <>
                              <td
                                className={date === today ? "habit-today" : ""}
                              >
                                <CheckboxField
                                  type={"checkbox"}
                                  className={"habit-check"}
                                  data-habit-check={habit.id}
                                  data-day={date}
                                  aria-label={
                                    habit.name + ", " + ctx.dayLabel(date)
                                  }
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
                              </td>
                            </>
                          }
                        </React.Fragment>
                      ))}
                      {"\n        "}
                      <td className={"habit-row-total"}>
                        {ctx.habitCheckCount(habit, info.key)}
                        {" / "}
                        {info.days}
                      </td>
                      {"\n      "}
                    </tr>
                  </>
                }
              </React.Fragment>
            ))}
          </tbody>
          {"\n    "}
        </table>
        {"\n  "}
      </div>
    </>
  );
}
