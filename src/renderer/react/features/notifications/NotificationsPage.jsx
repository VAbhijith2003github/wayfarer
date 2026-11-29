import React from "react";
import { useWorkspace } from "../../state/WorkspaceContext";
export function NotificationsPage(props) {
  const ctx = useWorkspace();
  const { now } = props;
  const entries = ctx.state.notifications ?? [];
  const unread = entries.filter((entry) => !entry.read).length;
  const lead = (ctx.state.settings.taskReminderLead ?? 10) * 60000;
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timeFormat = ctx.appTimeFormatter();
  const dateLabel = (at) =>
    ctx.dateKey(at) === ctx.dateKey(now) ? "Today" : dateFormat.format(at);
  const upcoming = ctx.state.quests
    .filter(
      (task) =>
        !task.completed &&
        !task.deletedAt &&
        !task.archivedAt &&
        !task.recurrenceHidden,
    )
    .map((task) => ({
      task,
      due: ctx.taskReminderTime(task),
    }))
    .filter(({ task, due }) => due > now && task.reminderSentFor !== due)
    .sort((a, b) => a.due - b.due)
    .slice(0, 20);
  return [
    ctx.heading("", "Notification centre", ""),
    <>
      {"\n    "}
      <section className={"card notification-list"}>
        {"\n      "}
        <h2>{"Upcoming reminders"}</h2>
        {"\n      "}
        {upcoming.length ? (
          upcoming.map(({ task, due }, rowIndex) => {
            const alert = Math.max(now, due - lead);
            return (
              <React.Fragment key={rowIndex}>
                {
                  <>
                    <div className={"notification-item"}>
                      {"\n          "}
                      <div>
                        <button
                          className={"notification-task"}
                          type={"button"}
                          data-action={"quest-details"}
                          data-id={task.id}
                        >
                          {task.title}
                        </button>
                        {"\n          "}
                        <div className={"muted small"}>
                          {"Task \xB7 "}
                          {dateLabel(due)}
                          {" at "}
                          {timeFormat.format(due)}
                        </div>
                      </div>
                      {"\n          "}
                      <div className={"notification-time"}>
                        <span className={"muted small"}>
                          {"Reminder \xB7 "}
                          {dateLabel(alert)}
                        </span>
                        {"\n          "}
                        <time datetime={new Date(alert).toISOString()}>
                          {timeFormat.format(alert)}
                        </time>
                      </div>
                      {"\n        "}
                    </div>
                  </>
                }
              </React.Fragment>
            );
          })
        ) : (
          <>
            <p className={"notification-empty muted"}>
              {
                "Add an @time to a task name or description to schedule a reminder."
              }
            </p>
          </>
        )}
        {"\n    "}
      </section>
      {"\n    "}
      {ctx.historySection(
        "notifications",
        <>
          {"History"}
          {unread ? (
            <>
              {" "}
              <span className={"notification-unread"}>
                {unread}
                {" unread"}
              </span>
            </>
          ) : (
            ""
          )}
          {"\n      "}
          {unread
            ? ctx.button("mark-notifications-read", "Mark all as read")
            : ""}
        </>,
        entries,
        (entry) => (
          <>
            <div
              className={"notification-item" + (entry.read ? "" : " is-unread")}
              title={entry.title + (entry.body ? "\n" + entry.body : "")}
            >
              {"\n        "}
              <div>
                <strong>
                  {entry.read ? (
                    ""
                  ) : (
                    <>
                      <i
                        className={"notification-dot"}
                        role={"img"}
                        aria-label={"Unread"}
                      />
                    </>
                  )}
                  {entry.title}
                </strong>
                {"\n        "}
                {entry.body ? (
                  <>
                    <div className={"muted small"}>{entry.body}</div>
                  </>
                ) : (
                  ""
                )}
              </div>
              {"\n        "}
              <div className={"notification-time"}>
                <span className={"muted small"}>{dateLabel(entry.at)}</span>
                {"\n        "}
                <time datetime={new Date(entry.at).toISOString()}>
                  {timeFormat.format(entry.at)}
                </time>
              </div>
              {"\n      "}
            </div>
          </>
        ),
        "Your notifications will appear here.",
        96,
      )}
    </>,
  ];
}
