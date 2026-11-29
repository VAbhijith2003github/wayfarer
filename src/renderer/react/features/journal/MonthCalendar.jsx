import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function MonthCalendar(props) {
  const ctx = useWorkspace();
  const {} = props;
  const month = ctx.journalMonth ?? ctx.journalDay.slice(0, 7);
  const date = new Date(month + "-01T12:00:00");
  const title = date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const offset = date.getDay();
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const today = ctx.dateKey(Date.now());
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const cells = Array.from(
    {
      length: Math.ceil((last + offset) / 7) * 7,
    },
    (_, index) => {
      const cell = new Date(date);
      cell.setDate(1 + index - offset);
      const key = ctx.dateKey(cell);
      const title = ctx.state.journalTitles?.[key]?.trim();
      const label =
        title ||
        (ctx.journalBlocks(key).some((block) => block.text.trim())
          ? "Untitled journal"
          : "");
      return (
        <>
          <button
            type={"button"}
            className={
              "calendar-day " + (key.slice(0, 7) !== month ? "other-month" : "")
            }
            data-journal={"open"}
            data-key={key}
            aria-pressed={key === ctx.journalDay}
            aria-label={ctx.dayLabel(key) + ", " + (label ? label : "empty")}
          >
            {"\n      "}
            <span
              className={
                "calendar-number " + (key === today ? "calendar-today" : "")
              }
            >
              {cell.getDate()}
            </span>
            {"\n      "}
            {label ? (
              <>
                <span className={"calendar-preview"}>{label}</span>
              </>
            ) : (
              ""
            )}
            {"\n    "}
          </button>
        </>
      );
    },
  );
  return (
    <>
      <section className={"card calendar"}>
        <div className={"row between calendar-header"}>
          <div>
            <span className={"eyebrow"}>{"Journal calendar"}</span>
            <h2>{title}</h2>
          </div>
          {"\n    "}
          <div className={"actions"}>
            {ctx.journalControl("month-prev", "‹", "", "Previous month")}
            {ctx.journalControl("today", "Today")}
            {ctx.journalControl("month-next", "›", "", "Next month")}
            {ctx.journalControl(
              "focus",
              "Open page",
              "",
              "Open the selected journal page",
            )}
          </div>
        </div>
        {"\n    "}
        <div className={"calendar-week"}>
          {weekdays.map((day, rowIndex) => (
            <React.Fragment key={day?.id ?? day?.key ?? rowIndex}>
              {
                <>
                  <span>{day}</span>
                </>
              }
            </React.Fragment>
          ))}
        </div>
        {"\n    "}
        <div className={"calendar-grid"}>{cells}</div>
      </section>
    </>
  );
}
