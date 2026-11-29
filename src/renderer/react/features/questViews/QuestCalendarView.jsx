import { DateField } from "../../components/DateField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestCalendarView(props) {
  const ctx = useWorkspace();
  const { quests, todayIds, day } = props;
  const month = ctx.questCalendar ?? day.key.slice(0, 7);
  const days = ctx.questCalendarMonth(month);
  const title = new Date(month + "-01T12:00:00").toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const dates = new Map();
  const unscheduled = [];
  for (const quest of quests) {
    const date = ctx.questDisplayDate(ctx.state, quest);
    if (!date) unscheduled.push(quest);
    else {
      if (!dates.has(date)) dates.set(date, []);
      dates.get(date).push(quest);
    }
  }
  return (
    <>
      <section className={"card quest-calendar"}>
        {ctx.questScheduleHeader(
          title,
          "Monthly plan",
          "month",
          <>
            <label className={"visually-hidden"} htmlFor={"quest-month-picker"}>
              {"Task month"}
            </label>
            <DateField
              id={"quest-month-picker"}
              type={"month"}
              min={"1900-01"}
              max={"9999-12"}
              defaultValue={month}
            />
          </>,
        )}
        {"\n    "}
        <div className={"quest-calendar-scroll"}>
          <div className={"quest-month-week"}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
              (d, rowIndex) => (
                <React.Fragment key={d?.id ?? d?.key ?? rowIndex}>
                  {
                    <>
                      <span>{d}</span>
                    </>
                  }
                </React.Fragment>
              ),
            )}
          </div>
          <div className={"quest-month-grid"}>
            {"\n    "}
            {days.map((date, rowIndex) => (
              <React.Fragment key={date?.id ?? date?.key ?? rowIndex}>
                {
                  <>
                    <div
                      data-calendar-day={date}
                      className={
                        "quest-day " +
                        (date.slice(0, 7) !== month ? "outside-month" : "") +
                        " " +
                        (date === ctx.dateKey(Date.now()) ? "is-today" : "")
                      }
                    >
                      <div className={"row between quest-day-top"}>
                        <span>{Number(date.slice(-2))}</span>
                        {"\n    "}
                        <button
                          type={"button"}
                          className={"quest-day-add"}
                          data-qv-add={date}
                          aria-label={"Add task on " + ctx.dayLabel(date)}
                        >
                          {"\uFF0B"}
                        </button>
                      </div>
                      {"\n    "}
                      <div className={"quest-day-items"}>
                        {(dates.get(date) ?? []).map((quest, rowIndex) => (
                          <React.Fragment
                            key={quest?.id ?? quest?.key ?? rowIndex}
                          >
                            {
                              <>
                                <button
                                  type={"button"}
                                  data-calendar-quest={quest.id}
                                  className={
                                    "quest-calendar-item " +
                                    (quest.completed ? "is-complete" : "")
                                  }
                                  data-action={"quest-details"}
                                  data-id={quest.id}
                                  title={quest.title}
                                >
                                  <span
                                    className={
                                      "quest-calendar-dot status-" +
                                      ctx.questColumn(quest, todayIds)
                                    }
                                    aria-hidden={"true"}
                                  >
                                    {quest.completed ? "✓" : ""}
                                  </span>
                                  <span>{quest.title}</span>
                                </button>
                              </>
                            }
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </>
                }
              </React.Fragment>
            ))}
            {"\n    "}
          </div>
        </div>
      </section>
      {ctx.questUnscheduled(unscheduled, todayIds)}
    </>
  );
}
