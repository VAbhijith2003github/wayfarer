import { DateField } from "../../components/DateField";
import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function QuestTimelineView(props) {
  const ctx = useWorkspace();
  const { quests, todayIds, day, now } = props;
  const mode = ctx.state.settings.timelineMode === "day" ? "day" : "week";
  const switcher = (
    <>
      <div
        className={"quest-view-switch planner-mode"}
        role={"group"}
        aria-label={"Timeline period"}
      >
        {"\n    "}
        <button
          type={"button"}
          data-timeline-mode={"day"}
          aria-pressed={mode === "day"}
        >
          {"Day"}
        </button>
        {"\n    "}
        <button
          type={"button"}
          data-timeline-mode={"week"}
          aria-pressed={mode === "week"}
        >
          {"Week"}
        </button>
      </div>
    </>
  );
  if (mode === "day")
    return ctx.plannerDayView(quests, todayIds, day, now, switcher);
  const dates = ctx.questWeekDays(ctx.questWeek ?? day.key);
  const title =
    new Date(dates[0] + "T12:00:00").toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }) +
    " – " +
    new Date(dates[6] + "T12:00:00").toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  return [
    switcher,
    <>
      <section className={"card quest-timeline"}>
        {ctx.questScheduleHeader(
          title,
          "Weekly agenda",
          "week",
          <>
            <label className={"visually-hidden"} htmlFor={"quest-week-picker"}>
              {"Week containing date"}
            </label>
            <DateField
              type={"date"}
              id={"quest-week-picker"}
              min={"1900-01-01"}
              max={"9999-12-31"}
              defaultValue={dates[0]}
            />
          </>,
        )}
        {"\n    "}
        {dates.map((date, rowIndex) => {
          const items = quests.filter(
            (q) => ctx.questDisplayDate(ctx.state, q) === date,
          );
          return (
            <React.Fragment key={date?.id ?? date?.key ?? rowIndex}>
              {
                <>
                  <section
                    className={
                      "quest-agenda-day " +
                      (date === ctx.dateKey(Date.now()) ? "is-today" : "")
                    }
                  >
                    <div className={"quest-agenda-date"}>
                      <span>
                        {new Date(date + "T12:00:00").toLocaleDateString(
                          undefined,
                          {
                            weekday: "short",
                          },
                        )}
                      </span>
                      <strong>{Number(date.slice(-2))}</strong>
                      <small>
                        {items.length} {items.length === 1 ? "task" : "tasks"}
                      </small>
                    </div>
                    {"\n    "}
                    <div className={"quest-agenda-content"}>
                      {items.map((q, rowIndex) => (
                        <React.Fragment key={q?.id ?? q?.key ?? rowIndex}>
                          {
                            <>
                              <article className={"quest-agenda-item"}>
                                {ctx.questStatusBadge(q, todayIds)}
                                {ctx.questRow(
                                  q,
                                  todayIds,
                                  now,
                                  true,
                                  false,
                                  true,
                                )}
                              </article>
                            </>
                          }
                        </React.Fragment>
                      ))}
                      {"\n    "}
                      <button
                        type={"button"}
                        className={"quest-agenda-add"}
                        data-qv-add={date}
                      >
                        {"\uFF0B "}
                        {items.length ? "Add task" : "Plan a task"}
                      </button>
                    </div>
                  </section>
                </>
              }
            </React.Fragment>
          );
        })}
      </section>
      {ctx.questUnscheduled(
        quests.filter((q) => !ctx.questDisplayDate(ctx.state, q)),
        todayIds,
      )}
    </>,
  ];
}
