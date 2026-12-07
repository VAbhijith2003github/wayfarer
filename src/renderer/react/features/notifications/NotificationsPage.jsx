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
    .sort((a, b) => a.due - b.due);
  const seenRecurring = new Set();
  const groupedUpcoming = upcoming.filter(({ task }) => !task.recurrenceId || (!seenRecurring.has(task.recurrenceId) && seenRecurring.add(task.recurrenceId)));
  return [
    ctx.heading("", "Notification centre", ""),
    <>
      {"\n    "}
      {ctx.historySection(
        "upcoming-notifications",
        "Upcoming reminders",
        groupedUpcoming,
        ({task,due}) => {
          const alert = Math.max(now,due-lead);
          return <div className="notification-item" title={task.title}>
            <div><button className="notification-task" type="button" data-action="quest-details" data-id={task.id}>{task.title}</button>
              <div className="muted small">Task · {dateLabel(due)} at {timeFormat.format(due)}</div>
            </div>
            <div className="notification-time"><span className="muted small">Reminder · {dateLabel(alert)}</span><time dateTime={new Date(alert).toISOString()}>{timeFormat.format(alert)}</time></div>
          </div>;
        },
        "Add an @time to a task name or description to schedule a reminder.",
        96,
      )}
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
